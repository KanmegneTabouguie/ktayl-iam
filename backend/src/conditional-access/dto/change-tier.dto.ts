import { IsIn } from 'class-validator';
import { APP_TIERS, type AppTier } from '../../catalog/entities/application.entity.js';

/** IGA-08/S043 — change an application's access tier (re-binds its Conditional-Access policy + audits). */
export class ChangeTierDto {
  @IsIn(APP_TIERS, { message: `tier must be one of: ${APP_TIERS.join(', ')}` })
  tier!: AppTier;
}
