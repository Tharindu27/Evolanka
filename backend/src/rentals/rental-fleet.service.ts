import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RentalVehicleStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRentalVehicleDto, UpdateRentalVehicleDto } from './dto/rental-vehicle.dto';

@Injectable()
export class RentalFleetService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(providerId: number, rentalId: number) {
    const rental = await this.rentalOf(providerId, rentalId);
    const vehicles = await this.prisma.rentalVehicle.findMany({
      where: { rentalId: rental.rentalId },
      orderBy: { createdAt: 'asc' },
    });
    return vehicles;
  }

  async create(providerId: number, rentalId: number, dto: CreateRentalVehicleDto) {
    const rental = await this.rentalOf(providerId, rentalId);
    await this.prisma.rentalVehicle.create({
      data: {
        rentalId: rental.rentalId,
        name: dto.name.trim(),
        category: dto.category,
        dailyRate: dto.dailyRate,
        seats: dto.seats,
        transmission: dto.transmission,
        fuel: dto.fuel.trim(),
        plate: dto.plate.trim().toUpperCase(),
        location: dto.location?.trim() || null,
      },
    });
    return this.listMine(providerId, rentalId);
  }

  async update(providerId: number, rentalId: number, vehicleId: number, dto: UpdateRentalVehicleDto) {
    await this.vehicleOf(providerId, rentalId, vehicleId);
    await this.prisma.rentalVehicle.update({
      where: { vehicleId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.dailyRate !== undefined ? { dailyRate: dto.dailyRate } : {}),
        ...(dto.seats !== undefined ? { seats: dto.seats } : {}),
        ...(dto.transmission !== undefined ? { transmission: dto.transmission } : {}),
        ...(dto.fuel !== undefined ? { fuel: dto.fuel.trim() } : {}),
        ...(dto.plate !== undefined ? { plate: dto.plate.trim().toUpperCase() } : {}),
        ...(dto.location !== undefined ? { location: dto.location.trim() || null } : {}),
        ...(dto.status !== undefined ? { status: dto.status as RentalVehicleStatus } : {}),
      },
    });
    return this.listMine(providerId, rentalId);
  }

  async remove(providerId: number, rentalId: number, vehicleId: number) {
    const vehicle = await this.vehicleOf(providerId, rentalId, vehicleId);
    const activeBooking = await this.prisma.rentalBooking.findFirst({
      where: { vehicleId: vehicle.vehicleId, status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    if (activeBooking) throw new ForbiddenException('This vehicle has an active or pending booking and cannot be removed');
    await this.prisma.rentalVehicle.delete({ where: { vehicleId } });
    return this.listMine(providerId, rentalId);
  }

  // The fleet a tourist can choose from when booking a live rental partner.
  async listPublic(rentalId: number) {
    return this.prisma.rentalVehicle.findMany({
      where: { rentalId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // One of the provider's own rental services; another provider's id is treated as not found.
  private async rentalOf(providerId: number, rentalId: number) {
    const rental = await this.prisma.rentalService.findFirst({ where: { rentalId, providerId }, select: { rentalId: true } });
    if (!rental) throw new NotFoundException('Rental service not found');
    return rental;
  }

  private async vehicleOf(providerId: number, rentalId: number, vehicleId: number) {
    const rental = await this.rentalOf(providerId, rentalId);
    const vehicle = await this.prisma.rentalVehicle.findFirst({ where: { vehicleId, rentalId: rental.rentalId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }
}
