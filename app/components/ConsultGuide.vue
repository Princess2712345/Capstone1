<script setup lang="ts">
import type { ConsultationGuide, Phrase } from '~/utils/consult'

const props = defineProps<{
  guide: ConsultationGuide
  showEnglish: boolean
  checkable?: boolean
  forPatient?: boolean
}>()

const asked = defineModel<boolean[]>('asked', { default: () => [] })

function line(phrase: Phrase) {
  return phrase[props.guide.language]
}

function gloss(phrase: Phrase) {
  return props.showEnglish && props.guide.language !== 'en' ? phrase.en : ''
}
</script>

<template>
  <div class="guide">
    <p v-if="!forPatient" class="guide-note">{{ guide.staffNote }}</p>

    <section class="guide-script">
      <p class="pt-kicker">Read aloud · {{ guide.languageName }}</p>
      <p class="guide-line">
        <strong>{{ line(guide.opening) }}</strong>
        <span v-if="gloss(guide.opening)" class="gloss">{{ gloss(guide.opening) }}</span>
      </p>
    </section>

    <section class="guide-block">
      <h3>Questions to ask</h3>
      <ol class="guide-list">
        <li v-for="(q, i) in guide.questions" :key="q.en">
          <label>
            <input v-if="checkable" v-model="asked[i]" type="checkbox">
            <span>
              <strong>{{ line(q) }}</strong>
              <span v-if="gloss(q)" class="gloss">{{ gloss(q) }}</span>
            </span>
          </label>
        </li>
      </ol>
    </section>

    <section class="guide-block guide-alert">
      <h3>Stop and refer if</h3>
      <ul class="guide-list plain">
        <li v-for="flag in guide.redFlags" :key="flag.en">
          <strong>{{ line(flag) }}</strong>
          <span v-if="gloss(flag)" class="gloss">{{ gloss(flag) }}</span>
        </li>
      </ul>
    </section>

    <section class="guide-block">
      <h3>At the station</h3>
      <ul class="guide-list plain">
        <li v-for="check in guide.checks" :key="check.en">
          <strong>{{ line(check) }}</strong>
          <span v-if="gloss(check)" class="gloss">{{ gloss(check) }}</span>
        </li>
      </ul>
    </section>

    <section class="guide-block">
      <h3>While waiting</h3>
      <ul class="guide-list plain">
        <li v-for="item in guide.counsel" :key="item.en">
          <strong>{{ line(item) }}</strong>
          <span v-if="gloss(item)" class="gloss">{{ gloss(item) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
