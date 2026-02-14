import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useAuthStore } from '../../store/authStore';
import { attendanceAPI } from '../../services/api';
import { format } from 'date-fns';

export default function AttendanceScreen() {
  const { employeeId } = useAuthStore();
  const [todayAttendance, setTodayAttendance] = useState<any>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (employeeId) {
      loadAttendance();
    }
  }, [employeeId]);

  const loadAttendance = async () => {
    if (!employeeId) return;
    
    try {
      setLoading(true);
      const response = await attendanceAPI.getByEmployee(employeeId);
      const today = format(new Date(), 'yyyy-MM-dd');
      const todayRecord = response.data.find((a: any) => a.date === today);
      
      setTodayAttendance(todayRecord);
      setAttendanceHistory(response.data.slice(0, 15));
    } catch (error) {
      console.error('Error loading attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    if (!employeeId) {
      Alert.alert('Error', 'Employee ID not found');
      return;
    }

    setChecking(true);
    try {
      // Request location permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      let location = null;
      
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        location = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        };
      }

      const response = await attendanceAPI.checkIn({
        employee_id: employeeId,
        location,
        notes: '',
      });

      setTodayAttendance(response.data);
      Alert.alert('Success', 'Checked in successfully!');
      loadAttendance();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to check in');
    } finally {
      setChecking(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayAttendance?.id) return;

    setChecking(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      let location = null;
      
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        location = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        };
      }

      await attendanceAPI.checkOut({
        attendance_id: todayAttendance.id,
        location,
        notes: '',
      });

      Alert.alert('Success', 'Checked out successfully!');
      loadAttendance();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to check out');
    } finally {
      setChecking(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present':
        return '#10b981';
      case 'late':
        return '#f59e0b';
      case 'absent':
        return '#ef4444';
      case 'half_day':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  };

  const formatTime = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'hh:mm a');
    } catch {
      return 'N/A';
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Attendance</Text>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadAttendance} />
        }
      >
        {/* Today's Check-in/out */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Today - {format(new Date(), 'MMM dd, yyyy')}</Text>
          
          {todayAttendance ? (
            <View>
              <View style={styles.timeRow}>
                <View style={styles.timeItem}>
                  <Ionicons name="enter-outline" size={24} color="#10b981" />
                  <Text style={styles.timeLabel}>Check In</Text>
                  <Text style={styles.timeValue}>
                    {formatTime(todayAttendance.check_in)}
                  </Text>
                </View>
                <View style={styles.timeItem}>
                  <Ionicons name="exit-outline" size={24} color="#ef4444" />
                  <Text style={styles.timeLabel}>Check Out</Text>
                  <Text style={styles.timeValue}>
                    {todayAttendance.check_out ? formatTime(todayAttendance.check_out) : '--:--'}
                  </Text>
                </View>
              </View>

              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(todayAttendance.status) },
                  ]}
                >
                  <Text style={styles.statusText}>
                    {todayAttendance.status.toUpperCase()}
                  </Text>
                </View>
                {todayAttendance.total_hours > 0 && (
                  <Text style={styles.hoursText}>
                    {todayAttendance.total_hours.toFixed(1)} hours
                  </Text>
                )}
              </View>

              {!todayAttendance.check_out && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.checkOutButton]}
                  onPress={handleCheckOut}
                  disabled={checking}
                >
                  <Ionicons name="exit-outline" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>
                    {checking ? 'Checking out...' : 'Check Out'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.actionButton, styles.checkInButton]}
              onPress={handleCheckIn}
              disabled={checking}
            >
              <Ionicons name="enter-outline" size={20} color="#fff" />
              <Text style={styles.actionButtonText}>
                {checking ? 'Checking in...' : 'Check In'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Attendance History */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Attendance History</Text>
          {attendanceHistory.map((record, index) => (
            <View key={record.id} style={styles.historyItem}>
              <View style={styles.historyLeft}>
                <Text style={styles.historyDate}>{record.date}</Text>
                <View style={styles.historyTimes}>
                  <Text style={styles.historyTime}>In: {formatTime(record.check_in)}</Text>
                  {record.check_out && (
                    <Text style={styles.historyTime}>Out: {formatTime(record.check_out)}</Text>
                  )}
                </View>
              </View>
              <View style={styles.historyRight}>
                <View
                  style={[
                    styles.historyStatusBadge,
                    { backgroundColor: getStatusColor(record.status) },
                  ]}
                >
                  <Text style={styles.historyStatusText}>{record.status}</Text>
                </View>
                {record.total_hours > 0 && (
                  <Text style={styles.historyHours}>{record.total_hours.toFixed(1)}h</Text>
                )}
              </View>
            </View>
          ))}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111827',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  timeItem: {
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
  },
  timeValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  hoursText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  checkInButton: {
    backgroundColor: '#10b981',
  },
  checkOutButton: {
    backgroundColor: '#ef4444',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  historyLeft: {
    flex: 1,
  },
  historyDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  historyTimes: {
    gap: 2,
  },
  historyTime: {
    fontSize: 13,
    color: '#6b7280',
  },
  historyRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  historyStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  historyStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  historyHours: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
});
