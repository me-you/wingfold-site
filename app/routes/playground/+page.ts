import { examples } from "../../lib/content.server.ts";

export interface PlaygroundData {
  code: string;
  examples: { slug: string; file: string; files: { name: string; code: string }[] }[];
}

const START = `<script lang="ts">
  let name = $state("Wingfold")
  let count = $state(0)
  let double = $derived(count * 2)
</script>

<h1>Hello, {name}!</h1>
<input bind:value={name} />

<button onclick={() => count++}>Clicked {count} times</button>
<p>Double: {double}</p>

{#if count >= 5}
  <p class="note">You found the button.</p>
{/if}

<style>
  h1 { font-size: 1.6rem }
  .note { color: rebeccapurple }
</style>
`;

export function load(): PlaygroundData {
  return { code: START, examples: examples.map((e) => ({ slug: e.slug, file: e.file, files: e.files })) };
}

export function title() {
  return "Playground | Wingfold";
}

export function meta() {
  return {
    description:
      "Write a Wingfold component and see the result, the generated JS and WebAssembly, and the diagnostics, all in your browser.",
  };
}
