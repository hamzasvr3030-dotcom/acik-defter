import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { TodayWidget } from './TodayWidget';
import { WEEK_WIDGET, WIDGET_NAME, loadWeekData, loadWidgetData, rowsFor } from './widgetData';
import { WeekWidget } from './WeekWidget';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName === WEEK_WIDGET) {
    if (['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED'].includes(props.widgetAction)) {
      props.renderWidget(<WeekWidget data={await loadWeekData()} height={props.widgetInfo.height} width={props.widgetInfo.width} />);
    }
    return;
  }
  if (props.widgetInfo.widgetName !== WIDGET_NAME) return;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const data = await loadWidgetData();
      props.renderWidget(<TodayWidget data={data} maxRows={rowsFor(props.widgetInfo.height)} />);
      break;
    }
    default:
      break;
  }
}
