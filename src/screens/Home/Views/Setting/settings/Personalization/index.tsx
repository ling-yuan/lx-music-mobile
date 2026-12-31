import { memo } from 'react'

import Section from '../../components/Section'
import IsEnableListeningTime from './IsEnableListeningTime'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_personalization')}>
      <IsEnableListeningTime />
    </Section>
  )
})
