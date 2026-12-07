import { Body, Controller, Get, Param, ParseEnumPipe, ParseIntPipe, Patch, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminAuthGuard, ContentModeratorGuard } from '../guards/admin-auth.guard';
import { AdminListingsService } from './admin-listings.service';
import { ListingDecisionDto } from './listing-decision.dto';
import type { ReviewableCategory } from './listing-sources';

const categoryPipe = new ParseEnumPipe({ TOUR_GUIDE: 'TOUR_GUIDE', RENTAL: 'RENTAL' });

// /admin/listings: provider listings awaiting review, and decisions on them.
@Controller('admin/listings')
@UseGuards(AdminAuthGuard, ContentModeratorGuard)
export class AdminListingsController {
  constructor(private readonly listings: AdminListingsService) {}

  @Get()
  list() {
    return this.listings.list();
  }

  @Get(':category/:id')
  detail(@Param('category', categoryPipe) category: ReviewableCategory, @Param('id', ParseIntPipe) id: number) {
    return this.listings.detail(category, id);
  }

  @Get(':category/:id/documents/:type')
  async document(
    @Param('category', categoryPipe) category: ReviewableCategory,
    @Param('id', ParseIntPipe) id: number,
    @Param('type') type: string,
    @Res() res: Response,
  ) {
    const file = await this.listings.document(category, id, type);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(file.buffer);
  }

  @Patch(':category/:id/status')
  decide(
    @Param('category', categoryPipe) category: ReviewableCategory,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ListingDecisionDto,
  ) {
    return this.listings.decide(category, id, dto.action, dto.reason);
  }
}
