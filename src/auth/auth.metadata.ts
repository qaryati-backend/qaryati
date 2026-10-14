import { SetMetadata } from '@nestjs/common';

export const PUBLIC = 'auth:public';
export const ROLES = 'auth:roles';
export type Role = 'ADMIN' | 'EDITOR' | 'REVIEWER';
export type AuthUser = {
  id: number;
  email: string;
  displayName: string;
  role: Role;
};
export const Public = () => SetMetadata(PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
