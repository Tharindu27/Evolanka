import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, UploadedFile, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { CommentDto, ReportPostDto, StoryDto } from './dto/social.dto';
import { SubmitPostDto } from './dto/post-input.dto';
import { OptionalJwtAuthGuard } from './optional-auth.guard';
import { postMedia, storyImage } from './post-media';
import { PostsService } from './posts.service';

@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  // Public feed; a valid token adds likes, bookmarks and members-only posts.
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  feed(@Req() req: Partial<AuthRequest>) {
    return this.posts.feed(req.user);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@Req() req: AuthRequest) {
    return this.posts.mine(req.user);
  }

  @Get('notices')
  @UseGuards(JwtAuthGuard)
  notices(@Req() req: AuthRequest) {
    return this.posts.notices(req.user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 3_600_000 } })
  @UseInterceptors(postMedia())
  create(@Req() req: AuthRequest, @Body() dto: SubmitPostDto, @UploadedFiles() files: Express.Multer.File[]) {
    return this.posts.create(req.user, dto.data, files ?? []);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(postMedia())
  update(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: SubmitPostDto, @UploadedFiles() files: Express.Multer.File[]) {
    return this.posts.update(req.user, id, dto.data, files ?? []);
  }

  @Delete('comments/:commentId')
  @UseGuards(JwtAuthGuard)
  removeComment(@Req() req: AuthRequest, @Param('commentId', ParseIntPipe) commentId: number) {
    return this.posts.removeComment(req.user, commentId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.posts.remove(req.user, id);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  like(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.posts.toggleLike(req.user, id);
  }

  @Post(':id/save')
  @UseGuards(JwtAuthGuard)
  save(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.posts.toggleSave(req.user, id);
  }

  @Get(':id/comments')
  @UseGuards(OptionalJwtAuthGuard)
  comments(@Req() req: Partial<AuthRequest>, @Param('id', ParseIntPipe) id: number) {
    return this.posts.comments(id, req.user);
  }

  @Post(':id/comments')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 3_600_000 } })
  addComment(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: CommentDto) {
    return this.posts.addComment(req.user, id, dto.text);
  }

  @Post(':id/report')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 3_600_000 } })
  report(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: ReportPostDto) {
    return this.posts.report(req.user, id, dto.reason, dto.note);
  }
}

@Controller('stories')
export class StoriesController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  list() {
    return this.posts.stories();
  }

  @Post()
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 3_600_000 } })
  @UseInterceptors(storyImage())
  create(@Req() req: AuthRequest, @Body() dto: StoryDto, @UploadedFile() file?: Express.Multer.File) {
    return this.posts.createStory(req.user, file, dto.caption);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.posts.removeStory(req.user, id);
  }
}
