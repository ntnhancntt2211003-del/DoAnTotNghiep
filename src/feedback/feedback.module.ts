import { Module } from '@nestjs/common';
import { FeedbackService } from './feedback.service';
import { FeedbackController } from './feedback.controller';
import { PrismaModule } from '@/prisma/prisma.module';
import { FilesModule } from '@/files/files.module';
import { NotificationModule } from '@/notification/notification.module';

@Module({
  imports: [PrismaModule, FilesModule, NotificationModule],
  controllers: [FeedbackController],
  providers: [FeedbackService],
  exports: [FeedbackService],
})
export class FeedbackModule {}
