import { Body, Controller, Get, Param, ParseIntPipe, ParseEnumPipe, Patch, Req, UseGuards } from '@nestjs/common';
import { AccountManagerGuard, AdminAuthGuard, type AdminRequest } from '../guards/admin-auth.guard';
import { UpdateAccountStatusDto } from './account-status.dto';
import { AdminUsersService, type AccountKind } from './admin-users.service';

// /admin/users/tourists and /admin/users/providers
const kindPipe = new ParseEnumPipe({ tourists: 'tourists', providers: 'providers' });
const toKind = (segment: string): AccountKind => (segment === 'tourists' ? 'tourist' : 'provider');

@Controller('admin/users')
@UseGuards(AdminAuthGuard, AccountManagerGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get(':kind')
  list(@Param('kind', kindPipe) kind: string) {
    return this.users.list(toKind(kind));
  }

  // Declared before ':kind/:id' routes that could otherwise shadow it.
  @Get('providers/:id/listings')
  providerListings(@Param('id', ParseIntPipe) id: number) {
    return this.users.providerListings(id);
  }

  @Get(':kind/:id')
  detail(@Param('kind', kindPipe) kind: string, @Param('id', ParseIntPipe) id: number) {
    return this.users.detail(toKind(kind), id);
  }

  @Patch(':kind/:id/status')
  setStatus(
    @Req() req: AdminRequest,
    @Param('kind', kindPipe) kind: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountStatusDto,
  ) {
    return this.users.setStatus(req.admin, toKind(kind), id, dto.status, dto.reason);
  }
}
