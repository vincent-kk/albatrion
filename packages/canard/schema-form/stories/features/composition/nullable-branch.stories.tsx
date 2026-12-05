// Loaded by Storybook CSF through the features glob in .storybook/main.ts; each named export is one story.
import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  nullPromotionScenarios,
  unionScenarios,
} from '@aileron/schema-form-scenarios';

import { FeatureStory } from '../components/FeatureStory';
import { createFeatureStory } from '../components/createFeatureStory';
import { findScenario } from '../components/findScenario';

export default {
  title: 'Features/Composition/NullableBranch',
  component: FeatureStory,
  tags: ['autodocs'],
} satisfies Meta<typeof FeatureStory>;
type Story = StoryObj<typeof FeatureStory>;

/** Shared scenario `union.null-ancestor-input-promotion`. */
export const NullAncestorPromotion: Story = createFeatureStory(
  findScenario(unionScenarios, 'union.null-ancestor-input-promotion'),
);

/** Shared scenario `union.nullable-conditional-account`. */
export const ConditionalAccount: Story = createFeatureStory(
  findScenario(unionScenarios, 'union.nullable-conditional-account'),
);

/** Shared scenario `VALUE-036 loaded null leaves children unfilled until an object write`. */
export const LoadedNullUnfilled: Story = createFeatureStory(
  findScenario(
    nullPromotionScenarios,
    'VALUE-036 loaded null leaves children unfilled until an object write',
  ),
);

/** Shared scenario `LANDING-200 an object write promotes caller null and fills the sibling default`. */
export const NullWritePromotion: Story = createFeatureStory(
  findScenario(
    nullPromotionScenarios,
    'LANDING-200 an object write promotes caller null and fills the sibling default',
  ),
);
