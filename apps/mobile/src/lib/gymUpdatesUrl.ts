/**
 * Where the website keeps what's new on the map since its gyms were written
 * down (packages/gym-updates writes it, beside the app). Only a browser has
 * a site to ask; the phone apps get theirs from a GymGO server.
 */

import { Platform } from 'react-native';

export const UPDATES_URL = Platform.OS === 'web' ? `${process.env.EXPO_BASE_URL ?? ''}/gym-updates.json` : null;
