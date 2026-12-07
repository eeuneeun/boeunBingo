import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** 게이트웨이가 등록하는 동작들. 관리자 API가 이걸 통해 방/접속자를 다룬다. */
@Injectable()
export class AdminBridge {
  kick?: (userId: string) => void;
  closeRoom?: (roomId: string) => boolean;
  listRooms?: () => unknown[];
}

export interface Announcement {
  enabled: boolean;
  text: string;
}

@Injectable()
export class SettingsService implements OnModuleInit {
  maintenance = false;
  announcement: Announcement = { enabled: false, text: '' };

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const rows = await this.prisma.setting.findMany({
      where: { key: { in: ['maintenance', 'announcement'] } },
    });
    for (const r of rows) {
      if (r.key === 'maintenance') this.maintenance = r.value === 'true';
      if (r.key === 'announcement') {
        try {
          this.announcement = JSON.parse(r.value);
        } catch {
          /* 무시 */
        }
      }
    }
  }

  async raw(key: string) {
    return (
      (await this.prisma.setting.findUnique({ where: { key } }))?.value ?? null
    );
  }
  async put(key: string, value: string) {
    await this.prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
  async setMaintenance(v: boolean) {
    this.maintenance = v;
    await this.put('maintenance', String(v));
  }
  async setAnnouncement(a: Announcement) {
    this.announcement = a;
    await this.put('announcement', JSON.stringify(a));
  }
}

@Injectable()
export class BanService implements OnModuleInit {
  private readonly banned = new Set<string>();
  constructor(
    private readonly prisma: PrismaService,
    private readonly bridge: AdminBridge,
  ) {}

  async onModuleInit() {
    const rows = await this.prisma.user.findMany({
      where: { status: 'BANNED' },
      select: { id: true },
    });
    rows.forEach((r) => this.banned.add(r.id));
  }
  has(id: string) {
    return this.banned.has(id);
  }
  set(id: string, banned: boolean) {
    if (banned) {
      this.banned.add(id);
      this.bridge.kick?.(id);
    } else {
      this.banned.delete(id);
    }
  }
}
