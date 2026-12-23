import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { BuilderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { offsetPageFromDb, pageLimit, wrapList } from '../common/pagination';
import { StorageService } from '../storage/storage.service';
import {
  ABOUT_MAX,
  ADDRESS_MAX,
  CITY_MAX,
  CLIENT_MAX,
  DEFAULT_BUILDER_TYPES,
  DESCRIPTION_MAX,
  NAME_MAX,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  SUMMARY_MAX,
  TAGLINE_MAX,
  cleanEmail,
  cleanGallery,
  cleanMediaUrl,
  cleanOptional,
  cleanPhone,
  cleanServices,
  cleanText,
  cleanWebsite,
  companyPublishBlockers,
  isSlug,
  likeSafe,
  projectPublishBlockers,
  slugify,
} from './builders-policy';
import type {
  BuilderListQueryDto,
  CreateBuilderCompanyDto,
  CreateBuilderProjectDto,
  CreateBuilderTypeDto,
  UpdateBuilderCompanyDto,
  UpdateBuilderProjectDto,
  UpdateBuilderTypeDto,
} from './dto';

const TYPE_SELECT = {
  id: true,
  slug: true,
  name: true,
  sortOrder: true,
  isActive: true,
} satisfies Prisma.BuilderTypeSelect;

const LIST_SELECT = {
  id: true,
  slug: true,
  name: true,
  tagline: true,
  logoUrl: true,
  coverUrl: true,
  city: true,
  phone: true,
  featured: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
  type: { select: { id: true, slug: true, name: true } },
  _count: { select: { projects: { where: { status: BuilderStatus.published } } } },
} satisfies Prisma.BuilderCompanySelect;

const PROJECT_SELECT = {
  id: true,
  companyId: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  city: true,
  completedYear: true,
  clientName: true,
  coverUrl: true,
  galleryUrls: true,
  featured: true,
  sortOrder: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BuilderProjectSelect;

@Injectable()
export class BuildersService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
  ) {}

  async onModuleInit() {
    await this.ensureDefaultTypes();
  }

  private async audit(actorId: string, action: string, entity: string, id: string) {
    await this.prisma.auditLog.create({
      data: { actorId, action, entity, entityId: id },
    });
  }

  private wrapMedia<T>(fn: () => T): T {
    try {
      return fn();
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  private async uniqueCompanySlug(base: string, ignoreId?: string): Promise<string> {
    const root = slugify(base);
    if (!isSlug(root)) throw new BadRequestException('Add a name that can become a URL slug');
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? root : `${root.slice(0, 70)}-${i + 1}`;
      const hit = await this.prisma.builderCompany.findUnique({ where: { slug }, select: { id: true } });
      if (!hit || hit.id === ignoreId) return slug;
    }
    throw new ConflictException('Could not find a free slug for that company');
  }

  private async uniqueProjectSlug(companyId: string, base: string, ignoreId?: string): Promise<string> {
    const root = slugify(base);
    if (!isSlug(root)) throw new BadRequestException('Add a title that can become a URL slug');
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? root : `${root.slice(0, 70)}-${i + 1}`;
      const hit = await this.prisma.builderProject.findUnique({
        where: { companyId_slug: { companyId, slug } },
        select: { id: true },
      });
      if (!hit || hit.id === ignoreId) return slug;
    }
    throw new ConflictException('Could not find a free slug for that project');
  }

  private async uniqueTypeSlug(base: string, ignoreId?: string): Promise<string> {
    const root = slugify(base);
    if (!isSlug(root)) throw new BadRequestException('Add a type name that can become a URL slug');
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? root : `${root.slice(0, 70)}-${i + 1}`;
      const hit = await this.prisma.builderType.findUnique({ where: { slug }, select: { id: true } });
      if (!hit || hit.id === ignoreId) return slug;
    }
    throw new ConflictException('Could not find a free slug for that type');
  }

  async ensureDefaultTypes() {
    if ((await this.prisma.builderType.count()) > 0) return;
    for (const type of DEFAULT_BUILDER_TYPES) {
      await this.prisma.builderType.create({ data: { ...type, isActive: true } });
    }
  }

  private async requireType(typeId: string, mustBeActive = false) {
    const type = await this.prisma.builderType.findUnique({ where: { id: typeId } });
    if (!type) throw new BadRequestException('Choose a valid company type');
    if (mustBeActive && !type.isActive) throw new BadRequestException('That company type is inactive');
    return type;
  }

  private async serviceMatchIds(q: string): Promise<string[]> {
    const pattern = `%${likeSafe(q)}%`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "BuilderCompany"
      WHERE EXISTS (
        SELECT 1 FROM unnest(services) AS s
        WHERE s ILIKE ${pattern} ESCAPE '\\'
      )
    `;
    return rows.map((row) => row.id);
  }

  private searchWhere(q: string, serviceIds: string[], publishedProjectsOnly: boolean): Prisma.BuilderCompanyWhereInput {
    return {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { tagline: { contains: q, mode: 'insensitive' } },
        { about: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
        ...(serviceIds.length ? [{ id: { in: serviceIds } }] : []),
        {
          projects: {
            some: {
              ...(publishedProjectsOnly ? { status: BuilderStatus.published } : {}),
              title: { contains: q, mode: 'insensitive' },
            },
          },
        },
      ],
    };
  }

  async listPublicTypes() {
    const items = await this.prisma.builderType.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: TYPE_SELECT,
    });
    return wrapList(items);
  }

  async listAdminTypes() {
    const items = await this.prisma.builderType.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { ...TYPE_SELECT, _count: { select: { companies: true } } },
    });
    return wrapList(items);
  }

  async createType(actorId: string, dto: CreateBuilderTypeDto) {
    const name = cleanText(dto.name, NAME_MAX);
    const slug = dto.slug?.trim() ? dto.slug.trim() : await this.uniqueTypeSlug(name);
    if (!isSlug(slug)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
    try {
      const type = await this.prisma.builderType.create({
        data: {
          name,
          slug,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
      await this.audit(actorId, 'builder_type.create', 'builder_type', type.id);
      return type;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('That type name or slug is already used');
      }
      throw e;
    }
  }

  async updateType(actorId: string, id: string, dto: UpdateBuilderTypeDto) {
    const current = await this.prisma.builderType.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Type not found');
    const name = dto.name !== undefined ? cleanText(dto.name, NAME_MAX) : current.name;
    let slug = current.slug;
    if (dto.slug !== undefined) {
      const next = dto.slug.trim();
      if (!isSlug(next)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
      slug = next;
    }
    try {
      const type = await this.prisma.builderType.update({
        where: { id },
        data: {
          name,
          slug,
          sortOrder: dto.sortOrder ?? current.sortOrder,
          isActive: dto.isActive ?? current.isActive,
        },
      });
      await this.audit(actorId, 'builder_type.update', 'builder_type', type.id);
      return type;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('That type name or slug is already used');
      }
      throw e;
    }
  }

  async removeType(actorId: string, id: string) {
    const current = await this.prisma.builderType.findUnique({
      where: { id },
      include: { _count: { select: { companies: true } } },
    });
    if (!current) throw new NotFoundException('Type not found');
    if (current._count.companies > 0) {
      throw new BadRequestException('Move or delete companies that use this type, or deactivate it instead');
    }
    await this.prisma.builderType.delete({ where: { id } });
    await this.audit(actorId, 'builder_type.delete', 'builder_type', id);
    return { ok: true };
  }

  async listPublic(query: BuilderListQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const take = pageLimit(query.limit, 12);
    const q = (query.q ?? '').trim();
    const city = (query.city ?? '').trim();
    const typeSlug = (query.type ?? '').trim();
    const serviceIds = q ? await this.serviceMatchIds(q) : [];
    const where: Prisma.BuilderCompanyWhereInput = {
      status: BuilderStatus.published,
      ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
      ...(typeSlug && typeSlug !== 'all' ? { type: { slug: typeSlug, isActive: true } } : {}),
      ...(q ? this.searchWhere(q, serviceIds, true) : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.builderCompany.count({ where }),
      this.prisma.builderCompany.findMany({
        where,
        orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * take,
        take,
        select: LIST_SELECT,
      }),
    ]);
    return offsetPageFromDb(
      items.map((item) => ({ ...item, projectCount: item._count.projects })),
      total,
      page,
      take,
    );
  }

  async publicBySlug(slug: string) {
    const company = await this.prisma.builderCompany.findFirst({
      where: { slug, status: BuilderStatus.published },
      include: {
        type: { select: TYPE_SELECT },
        projects: {
          where: { status: BuilderStatus.published },
          orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { publishedAt: 'desc' }],
          select: PROJECT_SELECT,
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return { ...company, projectCount: company.projects.length };
  }

  async listAdmin(query: BuilderListQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const take = pageLimit(query.limit, 20);
    const q = (query.q ?? '').trim();
    const city = (query.city ?? '').trim();
    const type = (query.type ?? '').trim();
    const status = query.status && query.status !== 'all' ? query.status : undefined;
    const serviceIds = q ? await this.serviceMatchIds(q) : [];
    const where: Prisma.BuilderCompanyWhereInput = {
      ...(status ? { status } : {}),
      ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
      ...(type && type !== 'all' ? { OR: [{ typeId: type }, { type: { slug: type } }] } : {}),
      ...(q ? this.searchWhere(q, serviceIds, false) : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.builderCompany.count({ where }),
      this.prisma.builderCompany.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * take,
        take,
        select: {
          ...LIST_SELECT,
          _count: { select: { projects: true } },
        },
      }),
    ]);
    return offsetPageFromDb(
      items.map((item) => ({ ...item, projectCount: item._count.projects })),
      total,
      page,
      take,
    );
  }

  async adminById(id: string) {
    const company = await this.prisma.builderCompany.findUnique({
      where: { id },
      include: {
        type: { select: TYPE_SELECT },
        projects: {
          orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { updatedAt: 'desc' }],
          select: PROJECT_SELECT,
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  private companyData(dto: CreateBuilderCompanyDto | UpdateBuilderCompanyDto, current?: {
    name: string;
    typeId: string;
    tagline: string;
    about: string;
    logoUrl: string | null;
    coverUrl: string | null;
    galleryUrls: string[];
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    website: string | null;
    address: string | null;
    city: string;
    lat: number | null;
    lng: number | null;
    services: string[];
    yearsActive: number | null;
    featured: boolean;
    seoTitle: string | null;
    seoDescription: string | null;
  }) {
    return this.wrapMedia(() => ({
      name: dto.name !== undefined ? cleanText(dto.name, NAME_MAX) : current?.name,
      typeId: dto.typeId ?? current?.typeId,
      tagline: dto.tagline !== undefined ? cleanText(dto.tagline, TAGLINE_MAX) : current?.tagline ?? '',
      about: dto.about !== undefined ? cleanText(dto.about, ABOUT_MAX) : current?.about ?? '',
      logoUrl: dto.logoUrl !== undefined ? cleanMediaUrl(dto.logoUrl) : current?.logoUrl ?? null,
      coverUrl: dto.coverUrl !== undefined ? cleanMediaUrl(dto.coverUrl) : current?.coverUrl ?? null,
      galleryUrls: dto.galleryUrls !== undefined ? cleanGallery(dto.galleryUrls) : current?.galleryUrls ?? [],
      phone: dto.phone !== undefined ? cleanPhone(dto.phone) : current?.phone ?? null,
      whatsapp: dto.whatsapp !== undefined ? cleanPhone(dto.whatsapp) : current?.whatsapp ?? null,
      email: dto.email !== undefined ? cleanEmail(dto.email) : current?.email ?? null,
      website: dto.website !== undefined ? cleanWebsite(dto.website) : current?.website ?? null,
      address: dto.address !== undefined ? cleanOptional(dto.address, ADDRESS_MAX) : current?.address ?? null,
      city: dto.city !== undefined ? cleanText(dto.city, CITY_MAX) : current?.city ?? '',
      lat: dto.lat !== undefined ? dto.lat : current?.lat ?? null,
      lng: dto.lng !== undefined ? dto.lng : current?.lng ?? null,
      services: dto.services !== undefined ? cleanServices(dto.services) : current?.services ?? [],
      yearsActive: dto.yearsActive !== undefined ? dto.yearsActive : current?.yearsActive ?? null,
      featured: dto.featured !== undefined ? dto.featured : current?.featured ?? false,
      seoTitle: dto.seoTitle !== undefined ? cleanOptional(dto.seoTitle, SEO_TITLE_MAX) : current?.seoTitle ?? null,
      seoDescription:
        dto.seoDescription !== undefined
          ? cleanOptional(dto.seoDescription, SEO_DESCRIPTION_MAX)
          : current?.seoDescription ?? null,
    }));
  }

  async create(actorId: string, dto: CreateBuilderCompanyDto) {
    await this.requireType(dto.typeId, true);
    const data = this.companyData(dto);
    const slug = dto.slug?.trim() ? dto.slug.trim() : await this.uniqueCompanySlug(data.name ?? dto.name);
    if (dto.slug?.trim() && dto.slug.trim() !== slug) {
      throw new ConflictException('That slug is already used');
    }
    if (dto.slug?.trim()) {
      const taken = await this.prisma.builderCompany.findUnique({ where: { slug }, select: { id: true } });
      if (taken) throw new ConflictException('That slug is already used');
    }
    const company = await this.prisma.builderCompany.create({
      data: {
        name: data.name!,
        typeId: data.typeId!,
        slug,
        tagline: data.tagline,
        about: data.about,
        logoUrl: data.logoUrl,
        coverUrl: data.coverUrl,
        galleryUrls: data.galleryUrls,
        phone: data.phone,
        whatsapp: data.whatsapp,
        email: data.email,
        website: data.website,
        address: data.address,
        city: data.city,
        lat: data.lat,
        lng: data.lng,
        services: data.services,
        yearsActive: data.yearsActive,
        featured: data.featured,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
      },
    });
    await this.audit(actorId, 'builder.create', 'builder_company', company.id);
    return this.adminById(company.id);
  }

  async update(actorId: string, id: string, dto: UpdateBuilderCompanyDto) {
    const current = await this.adminById(id);
    if (dto.typeId) await this.requireType(dto.typeId);
    const data = this.companyData(dto, current);
    let slug = current.slug;
    if (dto.slug !== undefined) {
      const next = dto.slug.trim();
      if (!isSlug(next)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
      const taken = await this.prisma.builderCompany.findUnique({ where: { slug: next }, select: { id: true } });
      if (taken && taken.id !== id) throw new ConflictException('That slug is already used');
      slug = next;
    }
    await this.prisma.builderCompany.update({
      where: { id },
      data: {
        name: data.name,
        typeId: data.typeId,
        slug,
        tagline: data.tagline,
        about: data.about,
        logoUrl: data.logoUrl,
        coverUrl: data.coverUrl,
        galleryUrls: data.galleryUrls,
        phone: data.phone,
        whatsapp: data.whatsapp,
        email: data.email,
        website: data.website,
        address: data.address,
        city: data.city,
        lat: data.lat,
        lng: data.lng,
        services: data.services,
        yearsActive: data.yearsActive,
        featured: data.featured,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
      },
    });
    await this.audit(actorId, 'builder.update', 'builder_company', id);
    return this.adminById(id);
  }

  async publish(actorId: string, id: string) {
    const current = await this.adminById(id);
    const blockers = companyPublishBlockers(current);
    if (blockers.length) throw new BadRequestException(blockers.join(' '));
    await this.prisma.builderCompany.update({
      where: { id },
      data: {
        status: BuilderStatus.published,
        publishedAt: current.publishedAt ?? new Date(),
      },
    });
    await this.audit(actorId, 'builder.publish', 'builder_company', id);
    return this.adminById(id);
  }

  async unpublish(actorId: string, id: string) {
    await this.adminById(id);
    await this.prisma.builderCompany.update({
      where: { id },
      data: { status: BuilderStatus.draft },
    });
    await this.audit(actorId, 'builder.unpublish', 'builder_company', id);
    return this.adminById(id);
  }

  async remove(actorId: string, id: string) {
    await this.adminById(id);
    await this.prisma.builderCompany.delete({ where: { id } });
    await this.audit(actorId, 'builder.delete', 'builder_company', id);
    return { ok: true };
  }

  async listProjects(companyId: string) {
    await this.adminById(companyId);
    const items = await this.prisma.builderProject.findMany({
      where: { companyId },
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { updatedAt: 'desc' }],
      select: PROJECT_SELECT,
    });
    return wrapList(items);
  }

  async createProject(actorId: string, companyId: string, dto: CreateBuilderProjectDto) {
    await this.adminById(companyId);
    const title = cleanText(dto.title, NAME_MAX);
    const slug = dto.slug?.trim() ? dto.slug.trim() : await this.uniqueProjectSlug(companyId, title);
    if (!isSlug(slug)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
    const taken = await this.prisma.builderProject.findUnique({
      where: { companyId_slug: { companyId, slug } },
      select: { id: true },
    });
    if (taken) throw new ConflictException('That project slug is already used');
    const project = await this.wrapMedia(() =>
      this.prisma.builderProject.create({
        data: {
          companyId,
          title,
          slug,
          summary: cleanText(dto.summary, SUMMARY_MAX),
          description: cleanText(dto.description, DESCRIPTION_MAX),
          city: cleanText(dto.city, CITY_MAX),
          completedYear: dto.completedYear ?? null,
          clientName: cleanOptional(dto.clientName, CLIENT_MAX),
          coverUrl: cleanMediaUrl(dto.coverUrl),
          galleryUrls: cleanGallery(dto.galleryUrls),
          featured: dto.featured ?? false,
          sortOrder: dto.sortOrder ?? 0,
        },
      }),
    );
    const saved = await project;
    await this.audit(actorId, 'builder_project.create', 'builder_project', saved.id);
    return saved;
  }

  async updateProject(actorId: string, companyId: string, projectId: string, dto: UpdateBuilderProjectDto) {
    const current = await this.prisma.builderProject.findFirst({ where: { id: projectId, companyId } });
    if (!current) throw new NotFoundException('Project not found');
    let slug = current.slug;
    if (dto.slug !== undefined) {
      const next = dto.slug.trim();
      if (!isSlug(next)) throw new BadRequestException('Use a short URL slug with letters, numbers, and hyphens');
      const taken = await this.prisma.builderProject.findUnique({
        where: { companyId_slug: { companyId, slug: next } },
        select: { id: true },
      });
      if (taken && taken.id !== projectId) throw new ConflictException('That project slug is already used');
      slug = next;
    }
    const project = await this.wrapMedia(() =>
      this.prisma.builderProject.update({
        where: { id: projectId },
        data: {
          title: dto.title !== undefined ? cleanText(dto.title, NAME_MAX) : current.title,
          slug,
          summary: dto.summary !== undefined ? cleanText(dto.summary, SUMMARY_MAX) : current.summary,
          description: dto.description !== undefined ? cleanText(dto.description, DESCRIPTION_MAX) : current.description,
          city: dto.city !== undefined ? cleanText(dto.city, CITY_MAX) : current.city,
          completedYear: dto.completedYear !== undefined ? dto.completedYear : current.completedYear,
          clientName: dto.clientName !== undefined ? cleanOptional(dto.clientName, CLIENT_MAX) : current.clientName,
          coverUrl: dto.coverUrl !== undefined ? cleanMediaUrl(dto.coverUrl) : current.coverUrl,
          galleryUrls: dto.galleryUrls !== undefined ? cleanGallery(dto.galleryUrls) : current.galleryUrls,
          featured: dto.featured !== undefined ? dto.featured : current.featured,
          sortOrder: dto.sortOrder !== undefined ? dto.sortOrder : current.sortOrder,
        },
      }),
    );
    const saved = await project;
    await this.audit(actorId, 'builder_project.update', 'builder_project', saved.id);
    return saved;
  }

  async publishProject(actorId: string, companyId: string, projectId: string) {
    const current = await this.prisma.builderProject.findFirst({ where: { id: projectId, companyId } });
    if (!current) throw new NotFoundException('Project not found');
    const blockers = projectPublishBlockers(current);
    if (blockers.length) throw new BadRequestException(blockers.join(' '));
    const project = await this.prisma.builderProject.update({
      where: { id: projectId },
      data: {
        status: BuilderStatus.published,
        publishedAt: current.publishedAt ?? new Date(),
      },
    });
    await this.audit(actorId, 'builder_project.publish', 'builder_project', project.id);
    return project;
  }

  async unpublishProject(actorId: string, companyId: string, projectId: string) {
    const current = await this.prisma.builderProject.findFirst({ where: { id: projectId, companyId } });
    if (!current) throw new NotFoundException('Project not found');
    const project = await this.prisma.builderProject.update({
      where: { id: projectId },
      data: { status: BuilderStatus.draft },
    });
    await this.audit(actorId, 'builder_project.unpublish', 'builder_project', project.id);
    return project;
  }

  async removeProject(actorId: string, companyId: string, projectId: string) {
    const current = await this.prisma.builderProject.findFirst({ where: { id: projectId, companyId } });
    if (!current) throw new NotFoundException('Project not found');
    await this.prisma.builderProject.delete({ where: { id: projectId } });
    await this.audit(actorId, 'builder_project.delete', 'builder_project', projectId);
    return { ok: true };
  }

  uploadImage(file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No image file uploaded');
    return this.storage.saveBuilderImage(file);
  }
}
