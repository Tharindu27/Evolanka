import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { SubmitPostDto } from './dto/post.dto';
import { postMedia } from './post-media';
import { PostsService } from './posts.service';

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Get('mine')
  mine(@Req() req: AuthRequest) {
    return this.posts.listMine(req.user);
  }

  @Post()
  @UseInterceptors(postMedia())
  create(@Req() req: AuthRequest, @Body() dto: SubmitPostDto, @UploadedFiles() files: Express.Multer.File[]) {
    return this.posts.create(req.user, dto.data, files ?? []);
  }

  @Patch(':id')
  @UseInterceptors(postMedia())
  update(
    @Req() req: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitPostDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.posts.update(req.user, id, dto.data, files ?? []);
  }

  @Delete(':id')
  remove(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.posts.remove(req.user, id);
  }
}

@Controller('public/posts')
export class PublicPostsController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  list() {
    return this.posts.listPublic();
  }
}
