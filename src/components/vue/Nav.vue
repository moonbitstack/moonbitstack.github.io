<script setup lang="ts">
// Vue, because the rail is one list bound to one piece of state. `v-for` with a
// class binding says that in three lines of template and needs no render
// function around it — and that template is the one place on this site where
// Pug is a simplification rather than a costume.

import { onMounted, onUnmounted, ref } from 'vue'
import { byGroup, groups, unlistedGroups } from '../../data/packages'
import { dict, getLang, type Lang } from '../../i18n'

const full = ref(false)
function syncFull() {
  full.value = document.documentElement.hasAttribute('data-full')
}
const here = ref<string>(groups[0].id)
const lang = ref<Lang>('en')
let watcher: IntersectionObserver | undefined

const onLang = (e: Event) => {
  const next = (e as CustomEvent<Lang>).detail
  if (next === 'en' || next === 'zh') lang.value = next
}

onMounted(() => {
  lang.value = getLang()
  syncFull()
  window.addEventListener('hashchange', syncFull)
  window.addEventListener('ms:lang', onLang)

  const seen = new Map<string, number>()
  watcher = new IntersectionObserver(
    (records) => {
      for (const record of records) seen.set(record.target.id, record.intersectionRatio)
      const [id, ratio] = [...seen].toSorted(([, a], [, b]) => b - a)[0] ?? ['', 0]
      if (ratio > 0) here.value = id
    },
    { threshold: [0, 0.2, 0.6, 1] },
  )
  for (const group of groups) {
    const node = document.getElementById(group.id)
    if (node) watcher.observe(node)
  }
})

onUnmounted(() => {
  window.removeEventListener('ms:lang', onLang)
  window.removeEventListener('hashchange', syncFull)
  watcher?.disconnect()
})
</script>

<template lang="pug">
nav.rail(:aria-label="dict[lang].domains")
  strong {{ dict[lang].domains }}
  a(
    v-for="group in groups"
    :key="group.id"
    :href="`#${group.id}`"
    :class="{ here: here === group.id, unlisted: unlistedGroups.has(group.id) }"
  )
    svg.icon(aria-hidden="true")
      use(:href="'#i-' + group.id")
    span {{ dict[lang].groups[group.id].title }}
    small {{ byGroup[group.id]?.filter(item => full || !item.unlisted).length }}
</template>
