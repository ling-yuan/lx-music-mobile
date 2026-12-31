import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { memo } from 'react'
import { View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'

import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const isEnableListeningTime = useSettingValue('player.isEnableListeningTime')
  const setIsEnableListeningTime = (isEnable: boolean) => {
    updateSetting({ 'player.isEnableListeningTime': isEnable })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isEnableListeningTime} label={t('setting_personalization_listening_time')} onChange={setIsEnableListeningTime} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
    marginBottom: 15,
  },
})
