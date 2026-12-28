import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { uploaderLists } from './uploader-lists.data.js';

interface UploaderListItem {
  key: string;
  aliases: string[];
  /** By language: `{ "en_US": "Splattershot", "ja_JP": "スプラシューター" }`. */
  name: Record<string, string>;
}

export interface UploaderLists {
  weapons: UploaderListItem[];
  stages: UploaderListItem[];
  salmonWeapons: UploaderListItem[];
}

const cached = () => Header('Cache-Control', 'public, max-age=3600');

/**
 * The lists of stat.ink's API that s3si.ts turns the game's names into keys
 * with. Always with every language, so stat.ink's `?full=1` makes no difference.
 */
@Public()
@Controller('v3')
export class UploaderListsController {
  @Get('weapon')
  @cached()
  weapons() {
    return uploaderLists.weapons;
  }

  @Get('stage')
  @cached()
  stages() {
    return uploaderLists.stages;
  }

  @Get('salmon/weapon')
  @cached()
  salmonWeapons() {
    return uploaderLists.salmonWeapons;
  }
}
