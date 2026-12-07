import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { MAX_GALLERY_PHOTOS } from '../location-images';

// Ticket prices are whole rupee amounts; an empty string means "not set".
const PRICE = /^(\d{1,7})?$/;

// Sent as a JSON string in the multipart field "data" next to the image files.
export class LocationInputDto {
  @IsString()
  @Matches(/\S/, { message: 'name must not be empty' })
  @MinLength(3)
  @MaxLength(150)
  name: string;

  @IsOptional() @IsString() @MaxLength(60) province?: string;
  @IsOptional() @IsString() @MaxLength(60) district?: string;
  @IsOptional() @IsString() @MaxLength(100) nearestTown?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  categories?: string[];

  @IsOptional() @IsString() @MaxLength(5000) description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(150, { each: true })
  highlights?: string[];

  @IsOptional() @IsString() @MaxLength(300) bestTime?: string;
  @IsOptional() @IsString() @MaxLength(300) openingDays?: string;
  @IsOptional() @IsBoolean() freeEntry?: boolean;
  @IsOptional() @IsString() @Matches(PRICE, { message: 'localAdultPrice must be a whole number in LKR (digits only)' }) localAdultPrice?: string;
  @IsOptional() @IsString() @Matches(PRICE, { message: 'localChildPrice must be a whole number in LKR (digits only)' }) localChildPrice?: string;
  @IsOptional() @IsString() @Matches(PRICE, { message: 'foreignAdultPrice must be a whole number in LKR (digits only)' }) foreignAdultPrice?: string;
  @IsOptional() @IsString() @Matches(PRICE, { message: 'foreignChildPrice must be a whole number in LKR (digits only)' }) foreignChildPrice?: string;
  @IsOptional() @IsString() @MaxLength(500) ticketNote?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;

  @IsOptional() @IsNumber({ allowNaN: false, allowInfinity: false }) @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @IsNumber({ allowNaN: false, allowInfinity: false }) @Min(-180) @Max(180) longitude?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(600, { each: true })
  travelTips?: string[];

  // Tourists and providers can save an unfinished location that admins do not see yet.
  @IsOptional() @IsBoolean() draft?: boolean;

  // Only when editing: the ids of the photos already saved that should be kept. Any other saved photo is removed.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_GALLERY_PHOTOS + 1)
  @IsInt({ each: true })
  keepPhotoIds?: number[];
}
