import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { echarts, type EChartsCoreOption } from './echarts'

type ChartInstance = ReturnType<typeof echarts.init>

interface ChartEvent {
  name?: string
  data?: { code?: string; name?: string; value?: unknown; [key: string]: unknown }
  seriesName?: string
}

export function useECharts(
  option: EChartsCoreOption,
  onClick?: (event: ChartEvent) => void,
): {
  containerRef: (node: HTMLDivElement | null) => void
  chartRef: RefObject<ChartInstance | null>
} {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const chartRef = useRef<ChartInstance | null>(null)
  const clickRef = useRef(onClick)
  clickRef.current = onClick

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    setElement(node)
  }, [])

  useEffect(() => {
    if (!element) return
    const chart = echarts.init(element, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    chart.on('click', (event) => clickRef.current?.(event as ChartEvent))
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(element)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [element])

  useEffect(() => {
    if (!element || !chartRef.current) return
    chartRef.current.setOption(option, { notMerge: true, lazyUpdate: true })
  }, [option, element])

  return { containerRef, chartRef }
}
