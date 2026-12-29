import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  JwtAuthGuard,
  type AuthRequest,
} from '../common/guards/jwt-auth.guard';
import { CreateFeedbackDto } from './dto/feedback.dto';
import { FeedbackService } from './feedback.service';

const touristId = (req: AuthRequest) => {
  if (req.user.role !== 'tourist')
    throw new ForbiddenException(
      'Sign in with a traveler account to send feedback',
    );
  return req.user.id;
};

// Travelers' feedback on Evolanka itself.
@Controller('feedback')
@UseGuards(JwtAuthGuard)
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get('prompt')
  prompt(@Req() req: AuthRequest) {
    return this.feedback.shouldAsk(touristId(req));
  }

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  create(@Req() req: AuthRequest, @Body() dto: CreateFeedbackDto) {
    return this.feedback.create(touristId(req), dto);
  }
}
