import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AdminAuthGuard, ContentModeratorGuard } from '../admin/guards/admin-auth.guard';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { RejectTourGuideDto, SubmitTourGuideDto, UpdateTourGuideDto } from './dto/tour-guide.dto';
import { GuideBookingsService } from './guide-bookings.service';
import { tourGuideFiles } from './tour-guide-files';
import { DOCUMENT_TYPES, TourGuidesService, type DocumentType, type TourGuideFiles } from './tour-guides.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') throw new ForbiddenException('Only service provider accounts can become tour guides');
  return req.user.id;
};

const documentPipe = new ParseEnumPipe(Object.fromEntries(DOCUMENT_TYPES.map((type) => [type, type])));

const send = (res: Response, file: { buffer: Buffer; mimeType: string; name: string }) => {
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(file.buffer);
};

@Controller('tour-guides')
@UseGuards(JwtAuthGuard)
export class TourGuidesController {
  constructor(private readonly guides: TourGuidesService) {}

  @Post('application')
  @UseInterceptors(tourGuideFiles())
  apply(@Req() req: AuthRequest, @Body() dto: SubmitTourGuideDto, @UploadedFiles() files: TourGuideFiles) {
    return this.guides.submit(providerId(req), dto.data, files ?? {});
  }

  @Get('me')
  mine(@Req() req: AuthRequest) {
    return this.guides.getMine(providerId(req));
  }

  @Patch('me')
  update(@Req() req: AuthRequest, @Body() dto: UpdateTourGuideDto) {
    return this.guides.updateMine(providerId(req), dto);
  }

  @Post('me/documents/:type')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(
    @Req() req: AuthRequest,
    @Param('type', documentPipe) type: DocumentType,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.guides.uploadDocument(providerId(req), type, file);
  }

  @Get('me/documents/:type')
  async download(@Req() req: AuthRequest, @Param('type', documentPipe) type: DocumentType, @Res() res: Response) {
    send(res, await this.guides.readOwnDocument(providerId(req), type));
  }
}

@Controller('public/tour-guides')
export class PublicTourGuidesController {
  constructor(
    private readonly guides: TourGuidesService,
    private readonly bookings: GuideBookingsService,
  ) {}

  @Get()
  list() {
    return this.guides.listPublic();
  }

  @Get(':id')
  one(@Param('id', ParseIntPipe) id: number) {
    return this.guides.getPublic(id);
  }

  @Get(':id/unavailable-dates')
  unavailable(@Param('id', ParseIntPipe) id: number) {
    return this.bookings.unavailableDates(id);
  }

  @Get(':id/reviews')
  reviews(@Param('id', ParseIntPipe) id: number) {
    return this.bookings.publicReviews(id);
  }
}

@Controller('admin/tour-guides')
@UseGuards(AdminAuthGuard, ContentModeratorGuard)
export class AdminTourGuidesController {
  constructor(private readonly guides: TourGuidesService) {}

  @Get()
  list() {
    return this.guides.listForAdmin();
  }

  @Patch(':id/approve')
  approve(@Param('id', ParseIntPipe) id: number) {
    return this.guides.approve(id);
  }

  @Patch(':id/reject')
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectTourGuideDto) {
    return this.guides.reject(id, dto.reason);
  }

  @Patch(':id/suspend')
  suspend(@Param('id', ParseIntPipe) id: number) {
    return this.guides.suspend(id);
  }

  @Get(':id/documents/:type')
  async document(@Param('id', ParseIntPipe) id: number, @Param('type', documentPipe) type: DocumentType, @Res() res: Response) {
    send(res, await this.guides.readDocumentForAdmin(id, type));
  }
}
