import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { BEARER_AUTH_SCHEME, COOKIE_AUTH_SCHEME } from '../swagger';
import { UploadImageResponseDto } from './dto/upload-image-response.dto';

@Roles(UserRole.Admin)
@ApiTags('Uploads')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@ApiCookieAuth(COOKIE_AUTH_SCHEME)
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Controller('uploads')
export class UploadsController {
  constructor(private readonly configService: ConfigService) {}

  @Post('image')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload an image (admin)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({
    description: 'Image uploaded',
    type: UploadImageResponseDto,
  })
  uploadImage(
    @UploadedFile() file: Express.Multer.File,
  ): UploadImageResponseDto {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const baseUrl = this.configService.get<string>(
      'UPLOADS_BASE_URL',
      '/uploads',
    );

    return {
      filename: file.filename,
      url: `${baseUrl}/${file.filename}`,
    };
  }
}
