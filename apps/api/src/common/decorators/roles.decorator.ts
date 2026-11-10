import { SetMetadata } from '@nestjs/common';
import type { Rol } from '@vetcare/shared';

export const ROLES_KEY = 'vetcare.roles';
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
