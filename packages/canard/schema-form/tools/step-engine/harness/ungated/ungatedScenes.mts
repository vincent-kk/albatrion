import { scenes as searched } from '../injectionCohort.mts';

export const scenes = searched.filter(([name]) => name.startsWith('mixed-')).map(([name, scene]) => {
  const { live, ...kept } = scene.spec.properties.kept;
  return [name + '-ungated', {
    ...scene,
    spec: { ...scene.spec, properties: { ...scene.spec.properties, kept } },
  }];
});
