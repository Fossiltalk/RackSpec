import type { RegistryEntry, RibbonDefinition } from '../../types.js';
import { US_JOINT_RIBBONS } from './us-joint.js';
import { ARMY_RIBBONS } from './us-army.js';
import { NAVY_RIBBONS } from './us-navy.js';

/**
 * Fill in each alias from the ribbon it points to, so that an award has one artwork
 * definition however many codes it has.
 */
export function resolveAliases(definitions: RibbonDefinition[]): RegistryEntry[] {
  const byId = new Map(definitions.map(d => [d.id, d]));
  return definitions.map(definition => {
    if (!('aliasOf' in definition)) return definition;
    const target = byId.get(definition.aliasOf);
    if (!target || 'aliasOf' in target) {
      throw new Error(`[rackspec] "${definition.id}" must be an alias of a ribbon with its own artwork, not "${definition.aliasOf}".`);
    }
    return { ...target, ...definition };
  });
}

export const ALL_RIBBONS: RegistryEntry[] = resolveAliases([
  ...US_JOINT_RIBBONS,
  ...ARMY_RIBBONS,
  ...NAVY_RIBBONS,
]);
