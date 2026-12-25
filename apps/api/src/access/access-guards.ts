import { OriginGuard } from './origin.guard';
import { RecogniseDeviceGuard } from './recognise-device.guard';
import { SignedInGuard } from './signed-in.guard';

/**
 * The guards of access, in the order they run (specs/005-authentication/research.md §6): recognise,
 * then check where the request comes from, then refuse. Declared as one list, so that no route takes
 * one without the others.
 *
 * They protect the routes of this folder alone: the content stays open until they are global
 * (specs/005-authentication, phase 9).
 */
export const ACCESS_GUARDS = [RecogniseDeviceGuard, OriginGuard, SignedInGuard] as const;
