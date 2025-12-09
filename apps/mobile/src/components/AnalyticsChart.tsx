import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Assessment } from '../types/assessment';

interface Props {
  assessments: Assessment[];
  metric: 'accuracy' | 'wpm';
}

const AnalyticsChart: React.FC<Props> = ({ assessments, metric }) => {
  const screenWidth = Dimensions.get('window').width;
  const chartWidth = screenWidth - 64;
  const chartHeight = 200;
  const padding = 40;

  if (assessments.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No data available</Text>
      </View>
    );
  }

  // Sort assessments by date
  const sortedAssessments = [...assessments].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  // Get values based on metric
  const values = sortedAssessments.map((assessment) =>
    metric === 'accuracy' ? assessment.accuracy : assessment.words_per_minute
  );

  // Calculate min and max for scaling
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const valueRange = maxValue - minValue || 1; // Avoid division by zero

  // Calculate chart dimensions
  const availableWidth = chartWidth - padding * 2;
  const availableHeight = chartHeight - padding * 2;
  const pointSpacing = availableWidth / (values.length - 1 || 1);

  // Generate points for the line
  const points = values.map((value, index) => {
    const x = padding + index * pointSpacing;
    const y = padding + availableHeight - ((value - minValue) / valueRange) * availableHeight;
    return { x, y, value };
  });

  // Generate SVG path
  const pathData = points
    .map((point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`;
      }
      return `L ${point.x} ${point.y}`;
    })
    .join(' ');

  // Generate grid lines
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = padding + availableHeight * (1 - ratio);
    const value = minValue + valueRange * ratio;
    return { y, value };
  });

  const metricLabel = metric === 'accuracy' ? 'Accuracy (%)' : 'Words Per Minute';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{metricLabel} Trend</Text>
      <View style={[styles.chartContainer, { width: chartWidth, height: chartHeight }]}>
        {/* Grid lines */}
        {gridLines.map((line, index) => (
          <View key={index} style={[styles.gridLine, { top: line.y, width: chartWidth }]}>
            <Text style={styles.gridLabel}>{line.value.toFixed(0)}</Text>
          </View>
        ))}

        {/* Line chart using View components */}
        {points.map((point, index) => {
          if (index === 0) return null;
          const prevPoint = points[index - 1];
          const lineWidth = Math.sqrt(
            Math.pow(point.x - prevPoint.x, 2) + Math.pow(point.y - prevPoint.y, 2)
          );
          const angle = Math.atan2(point.y - prevPoint.y, point.x - prevPoint.x) * (180 / Math.PI);

          return (
            <View
              key={index}
              style={[
                styles.line,
                {
                  left: prevPoint.x,
                  top: prevPoint.y,
                  width: lineWidth,
                  transform: [{ rotate: `${angle}deg` }],
                },
              ]}
            />
          );
        })}

        {/* Data points */}
        {points.map((point, index) => (
          <View
            key={`point-${index}`}
            style={[
              styles.point,
              {
                left: point.x - 4,
                top: point.y - 4,
              },
            ]}
          />
        ))}

        {/* X-axis labels */}
        {points.map((point, index) => {
          const assessment = sortedAssessments[index];
          const date = new Date(assessment.created_at);
          const label = `${date.getMonth() + 1}/${date.getDate()}`;
          
          return (
            <Text
              key={`label-${index}`}
              style={[
                styles.xAxisLabel,
                {
                  left: point.x - 20,
                  top: chartHeight - 20,
                },
              ]}
            >
              {label}
            </Text>
          );
        })}
      </View>

      {/* Statistics */}
      <View style={styles.statsContainer}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Average</Text>
          <Text style={styles.statValue}>
            {(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)}
            {metric === 'accuracy' ? '%' : ''}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Highest</Text>
          <Text style={styles.statValue}>
            {maxValue.toFixed(1)}
            {metric === 'accuracy' ? '%' : ''}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Lowest</Text>
          <Text style={styles.statValue}>
            {minValue.toFixed(1)}
            {metric === 'accuracy' ? '%' : ''}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  chartContainer: {
    position: 'relative',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
  },
  gridLine: {
    position: 'absolute',
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  gridLabel: {
    position: 'absolute',
    left: 4,
    top: -8,
    fontSize: 10,
    color: '#666',
  },
  line: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#007AFF',
  },
  point: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
    borderWidth: 2,
    borderColor: '#fff',
  },
  xAxisLabel: {
    position: 'absolute',
    fontSize: 10,
    color: '#666',
    width: 40,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  stat: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#007AFF',
  },
  emptyContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
});

export default AnalyticsChart;
