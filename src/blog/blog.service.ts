import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BlogPostStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { offsetPageFromDb, pageLimit } from '../common/pagination';
import { StorageService } from '../storage/storage.service';
import {
  excerptFrom,
  isSlug,
  publishBlockers,
  sanitizeHtml,
  slugify,
} from './blog-policy';
import type { BlogListQueryDto, CreateBlogPostDto, UpdateBlogPostDto } from './dto';

const LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  coverUrl: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BlogPostSelect;

@Injectable()
export class BlogService {
  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
  ) {}

  private async audit(actorId: string, action: string, id: string) {
    await this.prisma.auditLog.create({
      data: { actorId, action, entity: 'blog_post', entityId: id },
    });
  }

  private async uniqueSlug(base: string, ignoreId?: string): Promise<string> {
    const root = slugify(base);
    if (!isSlug(root)) throw new BadRequestException('Add a title that can become a URL slug');
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? root : `${root.slice(0, 70)}-${i + 1}`;
      const hit = await this.prisma.blogPost.findUnique({ where: { slug }, select: { id: true } });
      if (!hit || hit.id === ignoreId) return slug;
    }
    throw new ConflictException('Could not find a free slug for that title');
  }

  private cleanCover(url: string | null | undefined): string | null {
    const value = (url ?? '').trim();
    if (!value) return null;
    if (value.startsWith('/') && !value.startsWith('//')) return value;
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    } catch {
      /* fall through */
    }
    throw new BadRequestException('Cover image must be an uploaded file or an https URL');
  }

  async listPublic(page = 1, limit = 20) {
    const take = pageLimit(limit, 20);
    const where = { status: BlogPostStatus.published };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.blogPost.count({ where }),
      this.prisma.blogPost.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: (Math.max(1, page) - 1) * take,
        take,
        select: LIST_SELECT,
      }),
    ]);
    return offsetPageFromDb(items, total, Math.max(1, page), take);
  }

  async publicBySlug(slug: string) {
    const post = await this.prisma.blogPost.findFirst({
      where: { slug, status: BlogPostStatus.published },
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async listAdmin(query: BlogListQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const take = pageLimit(query.limit, 20);
    const q = (query.q ?? '').trim();
    const status = query.status && query.status !== 'all' ? query.status : undefined;
    const where: Prisma.BlogPostWhereInput = {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.blogPost.count({ where }),
      this.prisma.blogPost.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * take,
        take,
        select: LIST_SELECT,
      }),
    ]);
    return offsetPageFromDb(items, total, page, take);
  }

  async adminById(id: string) {
    const post = await this.prisma.blogPost.findUnique({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async create(actorId: string, dto: CreateBlogPostDto) {
    const title = dto.title.trim();
    const contentHtml = sanitizeHtml(dto.contentHtml);
    const slug = dto.slug?.trim()
      ? await this.uniqueSlug(dto.slug)
      : await this.uniqueSlug(title);
    if (dto.slug?.trim() && dto.slug.trim() !== slug) {
      throw new ConflictException('That slug is already used');
    }
    const post = await this.prisma.blogPost.create({
      data: {
        title,
        slug,
        excerpt: (dto.excerpt ?? '').trim() || excerptFrom(contentHtml, title),
        contentHtml,
        coverUrl: this.cleanCover(dto.coverUrl),
        seoTitle: dto.seoTitle?.trim() || null,
        seoDescription: dto.seoDescription?.trim() || null,
        authorId: actorId,
      },
    });
    await this.audit(actorId, 'blog.create', post.id);
    return post;
  }

  async update(actorId: string, id: string, dto: UpdateBlogPostDto) {
    const current = await this.adminById(id);
    const title = dto.title !== undefined ? dto.title.trim() : current.title;
    const contentHtml = dto.contentHtml !== undefined ? sanitizeHtml(dto.contentHtml) : current.contentHtml;
    let slug = current.slug;
    if (dto.slug !== undefined) {
      const next = dto.slug.trim();
      if (!isSlug(next)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
      const taken = await this.prisma.blogPost.findUnique({ where: { slug: next }, select: { id: true } });
      if (taken && taken.id !== id) throw new ConflictException('That slug is already used');
      slug = next;
    }
    const post = await this.prisma.blogPost.update({
      where: { id },
      data: {
        title,
        slug,
        contentHtml,
        excerpt:
          dto.excerpt !== undefined
            ? dto.excerpt.trim() || excerptFrom(contentHtml, title)
            : current.excerpt || excerptFrom(contentHtml, title),
        coverUrl: dto.coverUrl !== undefined ? this.cleanCover(dto.coverUrl) : current.coverUrl,
        seoTitle: dto.seoTitle !== undefined ? dto.seoTitle?.trim() || null : current.seoTitle,
        seoDescription:
          dto.seoDescription !== undefined ? dto.seoDescription?.trim() || null : current.seoDescription,
      },
    });
    await this.audit(actorId, 'blog.update', post.id);
    return post;
  }

  async publish(actorId: string, id: string) {
    const current = await this.adminById(id);
    const blockers = publishBlockers(current);
    if (blockers.length) throw new BadRequestException(blockers.join(' '));
    const post = await this.prisma.blogPost.update({
      where: { id },
      data: {
        status: BlogPostStatus.published,
        publishedAt: current.publishedAt ?? new Date(),
      },
    });
    await this.audit(actorId, 'blog.publish', post.id);
    return post;
  }

  async unpublish(actorId: string, id: string) {
    await this.adminById(id);
    const post = await this.prisma.blogPost.update({
      where: { id },
      data: { status: BlogPostStatus.draft },
    });
    await this.audit(actorId, 'blog.unpublish', post.id);
    return post;
  }

  async remove(actorId: string, id: string) {
    await this.adminById(id);
    await this.prisma.blogPost.delete({ where: { id } });
    await this.audit(actorId, 'blog.delete', id);
    return { ok: true };
  }

  uploadImage(file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No image file uploaded');
    return this.storage.saveBlogImage(file);
  }
}
