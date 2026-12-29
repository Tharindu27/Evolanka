import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AdminAuthGuard,
  ContentModeratorGuard,
} from '../guards/admin-auth.guard';
import { FeedbackQueryDto } from './admin-feedback.dto';
import { AdminFeedbackService } from './admin-feedback.service';

// What travelers think of Evolanka (the "would you recommend us?" answers). Every admin can read it.
@Controller('admin/feedback')
@UseGuards(AdminAuthGuard)
export class AdminFeedbackController {
  constructor(private readonly feedback: AdminFeedbackService) {}

  @Get()
  list(@Query() query: FeedbackQueryDto) {
    // The global ValidationPipe does not transform, so query numbers still arrive as strings.
    return this.feedback.list(
      query.group,
      query.days ? Number(query.days) : undefined,
    );
  }

  @Patch(':id/withdraw-public')
  @UseGuards(ContentModeratorGuard)
  withdrawPublic(@Param('id', ParseIntPipe) id: number) {
    return this.feedback.withdrawPublic(id);
  }
}
