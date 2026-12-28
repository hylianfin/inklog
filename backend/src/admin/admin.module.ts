import { Module } from '@nestjs/common';
import { AnnouncementsModule } from '../announcements/announcements.module.js';
import { BattlesModule } from '../battles/battles.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminController } from './admin.controller.js';
import { AdminPolicy } from './admin.policy.js';
import { AdminService } from './admin.service.js';
import { ModerationController } from './moderation.controller.js';
import { ModerationService } from './moderation.service.js';

@Module({
  imports: [AnnouncementsModule, BattlesModule, ReportsModule, UsersModule],
  controllers: [AdminController, ModerationController],
  providers: [AdminService, ModerationService, AdminPolicy],
})
export class AdminModule {}
