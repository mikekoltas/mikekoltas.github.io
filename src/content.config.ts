import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { repoSchema, useCaseSchema } from './lib/schemas';

// Editorial content: one file per repo and one per use case.
// A file that breaks the schema stops the build and names the file and field.
export const collections = {
  repos: defineCollection({
    loader: glob({ pattern: '*.yaml', base: './src/content/repos' }),
    schema: repoSchema,
  }),
  useCases: defineCollection({
    loader: glob({ pattern: '*.yaml', base: './src/content/use-cases' }),
    schema: useCaseSchema,
  }),
};
