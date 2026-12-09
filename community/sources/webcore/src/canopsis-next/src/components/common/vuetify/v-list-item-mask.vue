<template>
  <span>
    {{ texts.start }}<span class="v-list-item__mask">{{ texts.middle }}</span>{{ texts.end }}
  </span>
</template>

<script>
import { deburr } from 'lodash';
import { computed } from 'vue';

export default {
  props: {
    mask: {
      type: String,
      default: '',
    },
    text: {
      type: String,
      default: '',
    },
    ignoreAccents: {
      type: Boolean,
      default: false,
    },
  },

  setup(props) {
    const texts = computed(() => {
      const text = String(props.text ?? '');
      const mask = String(props.mask ?? '');

      if (!mask) {
        return {
          start: text,
          middle: '',
          end: '',
        };
      }

      let searchText = text.toLocaleLowerCase();
      const searchMask = props.ignoreAccents ? deburr(mask).toLowerCase() : mask.toLowerCase();
      const characterRanges = [];

      if (props.ignoreAccents) {
        searchText = '';

        /**
         * Map normalized characters back to the original text, including combining accents and ligatures.
         * Example: French "cœur" becomes "coeur", so normalized match positions must map back to "œ".
         */
        for (const match of text.matchAll(/.\p{M}*/gsu)) {
          const normalized = deburr(match[0]).toLowerCase();

          searchText += normalized;
          characterRanges.push(...Array(normalized.length).fill({
            start: match.index,
            end: match.index + match[0].length,
          }));
        }
      }

      const index = searchMask ? searchText.indexOf(searchMask) : -1;

      if (index < 0) {
        return {
          start: text,
          middle: '',
          end: '',
        };
      }

      const middleStartIndex = characterRanges[index]?.start ?? index;
      const middleEndIndex = characterRanges[index + searchMask.length - 1]?.end ?? index + mask.length;

      return {
        start: text.slice(0, middleStartIndex),
        middle: text.slice(middleStartIndex, middleEndIndex),
        end: text.slice(middleEndIndex),
      };
    });

    return {
      texts,
    };
  },
};
</script>

<style lang="scss">
.v-list-item__mask {
  color: rgb(var(--v-theme-primary));
}
</style>
