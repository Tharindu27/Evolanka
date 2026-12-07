import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export const POST_VISIBILITIES = ['PUBLIC', 'MEMBERS', 'PRIVATE'] as const;

// The multipart "data" field when creating a post.
export class PostInputDto {
  @IsOptional() @IsString() @MaxLength(2000)
  caption?: string;

  @IsOptional() @IsString() @MaxLength(120)
  location?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(15) @IsString({ each: true }) @MaxLength(40, { each: true })
  tags?: string[];

  @IsOptional() @IsString() @MaxLength(60)
  serviceType?: string;

  @IsOptional() @IsString() @MaxLength(120)
  serviceName?: string;

  @IsOptional() @IsIn(POST_VISIBILITIES)
  visibility?: (typeof POST_VISIBILITIES)[number];
}

// When editing, the media ids to keep; anything not listed is removed. Omit to keep all media.
export class PostUpdateDto extends PostInputDto {
  @IsOptional() @IsArray() @ArrayMaxSize(10) @Type(() => Number) @IsInt({ each: true })
  keepMediaIds?: number[];
}

export class SubmitPostDto {
  @IsString()
  data: string;
}
