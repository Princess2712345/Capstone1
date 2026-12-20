<script setup lang="ts">
import type { ConsultationGuide, LangChoice } from '~/utils/consult'
import { buildConsultationGuide, subjectAge } from '~/utils/consult'
import { extractSymptoms, scoreEsi } from '~/utils/nlp'

definePageMeta({ layout: 'portal' })

const route = useRoute()
const { identity } = usePatientPortal()
const { patients } = usePlatform()

const me = computed(() => patients.value.find(p => p.id === identity.value?.patientId) ?? null)

const languages: { id: LangChoice; label: string }[] = [
  { id: 'auto', label: 'Detect' },
  { id: 'ceb', label: 'Cebuano' },
  { id: 'fil', label: 'Filipino' },
  { id: 'en', label: 'English' }
]

const examples = [
  'Sakit sa dughan, lisod pagginhawa.',
  'Masakit ang dibdib ko at hirap akong huminga.',
  'Lagnat at ubo ng dalawang araw.',
  'I have a fever and a cough.'
]

const complaint = ref(String(route.query.complaint || ''))
const preference = ref<LangChoice>('auto')
const showEnglish = ref(false)
const guide = ref<ConsultationGuide | null>(null)

function build() {
  const text = complaint.value.trim()
  if (!text) return
  const age = subjectAge(text, me.value?.age ?? 30)
  const hits = extractSymptoms(text)
  const scored = scoreEsi(hits, age, text)
  guide.value = buildConsultationGuide({
    complaint: text,
    age,
    preference: preference.value,
    hits,
    esi: scored.esi,
    bypass: scored.bypass
  })
}

const nextHref = computed(() => {
  if (!guide.value) return '/portal/book'
  const query = complaint.value.trim() ? { complaint: complaint.value.trim() } : undefined
  if (guide.value.disposition === 'er') return { path: '/portal/emergency', query }
  return { path: '/portal/book', query }
})
</script>

<template>
  <div>
    <p class="pt-kicker">Valencia-Care</p>
    <h2 style="margin:6px 0 8px">Multilingual consultation guidance</h2>
    <p class="vc-lede">
      Describe what you feel in Cebuano, Filipino, or English. The guide tells you what the health worker will ask and when to go to the RHU or the ER. A clinician still confirms the plan.
    </p>

    <article class="pt-card" style="margin-top:16px">
      <div class="pt-chips" style="margin-bottom:12px">
        <button
          v-for="lang in languages"
          :key="lang.id"
          class="pt-chip"
          :class="{ on: preference === lang.id }"
          type="button"
          @click="preference = lang.id"
        >
          {{ lang.label }}
        </button>
      </div>
      <label class="field">
        <span>What are you feeling?</span>
        <textarea v-model="complaint" rows="4" placeholder="Isulat o i-type ang nararamdaman ninyo" />
      </label>
      <div class="pt-chips" style="margin:12px 0">
        <button v-for="ex in examples" :key="ex" class="pt-chip" type="button" @click="complaint = ex">{{ ex }}</button>
      </div>
      <button class="btn" type="button" @click="build">Show my guide</button>
    </article>

    <template v-if="guide">
      <article class="pt-card" style="margin-top:14px" :class="{ 'guide-alert': guide.disposition === 'er' }">
        <p class="pt-kicker">{{ guide.languageName }} · {{ guide.topicLabel[guide.language] }}</p>
        <p class="guide-disposition"><strong>{{ guide.dispositionLine[guide.language] }}</strong></p>
        <p v-if="showEnglish && guide.language !== 'en'" class="muted">{{ guide.dispositionLine.en }}</p>
      </article>

      <article class="pt-card" style="margin-top:14px">
        <label class="guide-toggle">
          <input v-model="showEnglish" type="checkbox">
          Show English under each line
        </label>
        <ConsultGuide :guide="guide" :show-english="showEnglish" for-patient />
        <NuxtLink class="btn" :to="nextHref" style="margin-top:8px">
          {{ guide.disposition === 'er' ? 'Open emergency help' : 'Book the next window' }}
        </NuxtLink>
      </article>
    </template>
  </div>
</template>
