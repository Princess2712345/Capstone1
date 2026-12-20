<script setup lang="ts">
import type { LangChoice } from '~/utils/consult'

const route = useRoute()
const {
  patients,
  lastTriage,
  lastGuide,
  runConsultation,
  commitTriageToSchedule,
  emergencyInsert
} = usePlatform()

const languages: { id: LangChoice; label: string }[] = [
  { id: 'auto', label: 'Detect' },
  { id: 'ceb', label: 'Cebuano' },
  { id: 'fil', label: 'Filipino' },
  { id: 'en', label: 'English' }
]

const examples = [
  { lang: 'Cebuano', text: 'Sakit sa dughan since last night, lisod pagginhawa, nagsingot.' },
  { lang: 'Filipino', text: 'Masakit ang dibdib ko at hirap akong huminga. Pinagpapawisan ako.' },
  { lang: 'Filipino', text: 'Lagnat at ubo ang anak ko, apat na taon, dalawang araw na.' },
  { lang: 'Cebuano', text: 'Hilanat ug ubo ang bata, 4 ka tuig, duha na ka adlaw.' },
  { lang: 'English', text: 'Watery diarrhea since yesterday. Thirsty and weak.' },
  { lang: 'Cebuano', text: 'Buntis, 28 weeks, dugo samtang buntis this morning.' },
  { lang: 'Filipino', text: 'Nahihilo ako at mataas ang dugo. Nainom ko na ang gamot sa altapresyon.' }
]

const patientId = ref(String(route.query.patient || patients.value[0]?.id || ''))
const complaint = ref(String(route.query.complaint || examples[0].text))
const preference = ref<LangChoice>('auto')
const showEnglish = ref(true)
const asked = ref<boolean[]>([])

const patient = computed(() => patients.value.find(p => p.id === patientId.value) ?? patients.value[0])

function build() {
  if (!patient.value || !complaint.value.trim()) return
  const { guide } = runConsultation(complaint.value.trim(), patient.value, preference.value)
  asked.value = guide.questions.map(() => false)
}

function commit() {
  if (!patient.value || !lastTriage.value) return
  if (lastGuide.value?.disposition === 'er' || lastTriage.value.bypassEr) {
    emergencyInsert(patient.value, lastTriage.value)
    return
  }
  commitTriageToSchedule(patient.value, lastTriage.value)
}

const confidenceLabel = computed(() => {
  const guide = lastGuide.value
  if (!guide) return ''
  if (preference.value !== 'auto') return `Set to ${guide.languageName}`
  if (guide.confidence === 'high') return `Detected ${guide.languageName}`
  if (guide.confidence === 'mixed') return `Mixed wording · using ${guide.languageName}`
  return `Little language signal · using ${guide.languageName}`
})
</script>

<template>
  <div>
    <header class="page-head">
      <div>
        <div class="brand-kicker" style="color: var(--gold)">Valencia-Care · Multilingual consultation guidance</div>
        <h1>Consultation guidance</h1>
        <p class="lede">
          An AI-assisted script for the barangay health worker and the RHU clinician.
          The same complaint is read back in Cebuano, Filipino, or English, with the questions,
          red flags, and the next desk in the Valencia network.
        </p>
      </div>
      <NuxtLink class="btn secondary" to="/triage">Specialty routing</NuxtLink>
    </header>

    <section class="split">
      <article class="card">
        <h2>Complaint in the patient’s words</h2>
        <div class="field" style="margin-bottom: 12px">
          <span>Patient</span>
          <select v-model="patientId">
            <option v-for="p in patients" :key="p.id" :value="p.id">
              {{ p.residentId }} · {{ p.name }} · {{ p.age }}{{ p.sex }} · {{ p.barangay }}
            </option>
          </select>
        </div>
        <p v-if="patient" class="muted" style="margin-top:0">
          Home station from catchment · Allergies: {{ patient.allergies.join(', ') || 'none' }}
          · {{ patient.conditions.join(', ') || 'No listed conditions' }}
        </p>
        <div class="field">
          <span>Language of the script</span>
          <div class="chips" style="margin-top:8px">
            <button
              v-for="lang in languages"
              :key="lang.id"
              class="chip lang-pick"
              :class="{ on: preference === lang.id }"
              type="button"
              @click="preference = lang.id"
            >
              {{ lang.label }}
            </button>
          </div>
        </div>
        <div class="field" style="margin-top:12px">
          <span>What the resident said</span>
          <textarea v-model="complaint" rows="5" />
        </div>
        <div class="chips consult-examples" style="margin: 12px 0">
          <button
            v-for="ex in examples"
            :key="ex.text"
            class="chip"
            type="button"
            style="cursor:pointer; text-align:left"
            @click="complaint = ex.text"
          >
            {{ ex.lang }} · {{ ex.text }}
          </button>
        </div>
        <div class="guide-actions">
          <button class="btn" type="button" @click="build">Build consultation guide</button>
          <button class="btn secondary" type="button" :disabled="!lastGuide" @click="commit">
            {{ lastGuide?.disposition === 'er' ? 'Send to Infirmary ER' : 'Commit to schedule' }}
          </button>
        </div>
      </article>

      <article class="card" v-if="lastGuide">
        <h2>{{ lastGuide.topicLabel.en }}</h2>
        <p>
          <span class="badge" :class="'esi-' + lastGuide.esi">ESI {{ lastGuide.esi }}</span>
          &nbsp;
          <span class="badge">{{ lastTriage?.specialty }}</span>
          &nbsp;
          <span class="badge">{{ lastGuide.languageName }}</span>
        </p>
        <p class="muted">{{ confidenceLabel }}</p>
        <p :class="lastGuide.disposition === 'er' ? 'flash alert' : 'flash'">
          {{ lastGuide.dispositionLine.en }}
        </p>
        <p v-if="lastTriage?.doctor">
          <strong>{{ lastTriage.doctor.name }}</strong>
          <span class="muted"> · {{ lastTriage.facility?.name }}</span>
        </p>
        <label class="guide-toggle">
          <input v-model="showEnglish" type="checkbox">
          Show the English line under the patient’s language
        </label>
      </article>
      <article class="card" v-else>
        <h2>Guide</h2>
        <p class="muted">
          Choose Detect to let the module pick Cebuano, Filipino, or English from the complaint,
          then read the script with the patient before anyone is booked.
        </p>
      </article>
    </section>

    <article v-if="lastGuide" class="card" style="margin-top:16px">
      <ConsultGuide v-model:asked="asked" :guide="lastGuide" :show-english="showEnglish" checkable />
    </article>
  </div>
</template>
