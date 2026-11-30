import { PostVisibility } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

// The only text field of the multipart request; it holds the JSON of PostInputDto.
export class SubmitPostDto {
  @IsString()
  data: string;
}

export class PostInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(60)
  serviceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serviceName?: string;

  @IsOptional()
  @IsEnum(PostVisibility)
  visibility?: PostVisibility;

  // Edit only: media already on the post that should be removed.
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  removeMediaIds?: number[];
}
