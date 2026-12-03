import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RentalVehicleStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRentalVehicleDto, UpdateRentalVehicleDto } from './dto/rental-vehicle.dto';

@Injectable()
export class RentalFleetService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(providerId: number) {
    const rental = await this.rentalOf(providerId);
    const vehicles = await this.prisma.rentalVehicle.findMany({
      where: { rentalId: rental.rentalId },
      orderBy: { createdAt: 'asc' },
    });
    return vehicles;
  }

  async create(providerId: number, dto: CreateRentalVehicleDto) {
    const rental = await this.rentalOf(providerId);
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
    return this.listMine(providerId);
  }

  async update(providerId: number, vehicleId: number, dto: UpdateRentalVehicleDto) {
    await this.vehicleOf(providerId, vehicleId);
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
    return this.listMine(providerId);
  }

  async remove(providerId: number, vehicleId: number) {
    const vehicle = await this.vehicleOf(providerId, vehicleId);
    const activeBooking = await this.prisma.rentalBooking.findFirst({
      where: { vehicleId: vehicle.vehicleId, status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    if (activeBooking) throw new ForbiddenException('This vehicle has an active or pending booking and cannot be removed');
    await this.prisma.rentalVehicle.delete({ where: { vehicleId } });
    return this.listMine(providerId);
  }

  // The fleet a tourist can choose from when booking a live rental partner.
  async listPublic(rentalId: number) {
    return this.prisma.rentalVehicle.findMany({
      where: { rentalId },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async rentalOf(providerId: number) {
    const rental = await this.prisma.rentalService.findUnique({ where: { providerId }, select: { rentalId: true } });
    if (!rental) throw new ForbiddenException('Complete your rental service application first');
    return rental;
  }

  private async vehicleOf(providerId: number, vehicleId: number) {
    const rental = await this.rentalOf(providerId);
    const vehicle = await this.prisma.rentalVehicle.findFirst({ where: { vehicleId, rentalId: rental.rentalId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }
}
