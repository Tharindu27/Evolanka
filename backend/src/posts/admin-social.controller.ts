import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard, ContentModeratorGuard, type AdminRequest } from '../admin/guards/admin-auth.guard';
import { AccountActionDto, LiftSuspensionDto, ModerationReasonDto, SuspendAccountDto } from './dto/social.dto';
import { SocialAdminService } from './social-admin.service';

@Controller('admin/social')
@UseGuards(AdminAuthGuard, ContentModeratorGuard)
export class AdminSocialController {
  constructor(private readonly social: SocialAdminService) {}

  @Get('posts')
  overview() {
    return this.social.overview();
  }

  @Get('posts/:id/comments')
  comments(@Param('id', ParseIntPipe) id: number) {
    return this.social.comments(id);
  }

  @Delete('comments/:id')
  deleteComment(@Param('id', ParseIntPipe) id: number) {
    return this.social.deleteComment(id);
  }

  @Patch('posts/:id/hide')
  hide(@Req() req: AdminRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: ModerationReasonDto) {
    return this.social.hide(req.admin, id, dto.reason, dto.note);
  }

  @Patch('posts/:id/unhide')
  unhide(@Param('id', ParseIntPipe) id: number) {
    return this.social.unhide(id);
  }

  @Patch('posts/:id/delete')
  remove(@Req() req: AdminRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: ModerationReasonDto) {
    return this.social.remove(req.admin, id, dto.reason, dto.note);
  }

  @Patch('posts/:id/restore')
  restore(@Param('id', ParseIntPipe) id: number) {
    return this.social.restore(id);
  }

  @Patch('posts/:id/dismiss-reports')
  dismissReports(@Param('id', ParseIntPipe) id: number) {
    return this.social.dismissReports(id);
  }

  @Patch('posts/:id/pin')
  pin(@Param('id', ParseIntPipe) id: number) {
    return this.social.togglePin(id);
  }

  @Post('users/warn')
  warn(@Req() req: AdminRequest, @Body() dto: AccountActionDto) {
    return this.social.warn(req.admin, { accountType: dto.accountType, accountId: dto.accountId }, dto.reason, dto.note, dto.postId);
  }

  @Post('users/suspend')
  suspend(@Req() req: AdminRequest, @Body() dto: SuspendAccountDto) {
    return this.social.suspend(req.admin, { accountType: dto.accountType, accountId: dto.accountId }, dto.days, dto.reason, dto.note, dto.postId);
  }

  @Post('users/lift-suspension')
  lift(@Body() dto: LiftSuspensionDto) {
    return this.social.liftSuspension({ accountType: dto.accountType, accountId: dto.accountId });
  }
}
