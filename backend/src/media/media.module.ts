import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { CloudinaryService } from './cloudinary.service';
import { ProviderDocumentsService } from './provider-documents.service';

@Module({
  imports: [StorageModule],
  providers: [CloudinaryService, ProviderDocumentsService],
  exports: [CloudinaryService, ProviderDocumentsService],
})
export class MediaModule {}
