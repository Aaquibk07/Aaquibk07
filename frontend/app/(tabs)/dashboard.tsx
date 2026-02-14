import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { dashboardAPI } from '../../services/api';
import { BarChart } from 'react-native-gifted-charts';

const { width } = Dimensions.get('window');

export default function DashboardScreen() {
  const { user, employeeId } = useAuthStore();
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const isAdmin = user?.role === 'admin' || user?.role === 'hr_manager';

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      if (isAdmin) {
        const response = await dashboardAPI.getAdminDashboard();
        setDashboard(response.data);
      } else if (employeeId) {
        const response = await dashboardAPI.getEmployeeDashboard(employeeId);
        setDashboard(response.data);
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderEmployeeDashboard = () => {
    if (!dashboard) return null;

    return (
      <>
        {/* Attendance Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>This Month's Attendance</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{dashboard.attendance?.present || 0}</Text>
              <Text style={styles.statLabel}>Present</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#f59e0b' }]}>
                {dashboard.attendance?.late || 0}
              </Text>
              <Text style={styles.statLabel}>Late</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {dashboard.attendance?.absent || 0}
              </Text>
              <Text style={styles.statLabel}>Absent</Text>
            </View>
          </View>
        </View>

        {/* Leave Balance */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Leave Balance</Text>
          <View style={styles.leaveBalanceContainer}>
            <View style={styles.leaveBalanceItem}>
              <View style={[styles.leaveBalanceCircle, { backgroundColor: '#10b981' }]}>
                <Text style={styles.leaveBalanceValue}>
                  {dashboard.leave_balance?.sick_leave || 0}
                </Text>
              </View>
              <Text style={styles.leaveBalanceLabel}>Sick Leave</Text>
            </View>
            <View style={styles.leaveBalanceItem}>
              <View style={[styles.leaveBalanceCircle, { backgroundColor: '#3b82f6' }]}>
                <Text style={styles.leaveBalanceValue}>
                  {dashboard.leave_balance?.casual_leave || 0}
                </Text>
              </View>
              <Text style={styles.leaveBalanceLabel}>Casual Leave</Text>
            </View>
            <View style={styles.leaveBalanceItem}>
              <View style={[styles.leaveBalanceCircle, { backgroundColor: '#8b5cf6' }]}>
                <Text style={styles.leaveBalanceValue}>
                  {dashboard.leave_balance?.earned_leave || 0}
                </Text>
              </View>
              <Text style={styles.leaveBalanceLabel}>Earned Leave</Text>
            </View>
          </View>
        </View>

        {/* Announcements */}
        {dashboard.announcements && dashboard.announcements.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Recent Announcements</Text>
            {dashboard.announcements.slice(0, 3).map((announcement: any) => (
              <View key={announcement.id} style={styles.announcementItem}>
                <View style={styles.announcementHeader}>
                  <Text style={styles.announcementTitle}>{announcement.title}</Text>
                  <View
                    style={[
                      styles.priorityBadge,
                      {
                        backgroundColor:
                          announcement.priority === 'high'
                            ? '#fee2e2'
                            : announcement.priority === 'normal'
                            ? '#dbeafe'
                            : '#e5e7eb',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        {
                          color:
                            announcement.priority === 'high'
                              ? '#ef4444'
                              : announcement.priority === 'normal'
                              ? '#3b82f6'
                              : '#6b7280',
                        },
                      ]}
                    >
                      {announcement.priority}
                    </Text>
                  </View>
                </View>
                <Text style={styles.announcementContent} numberOfLines={2}>
                  {announcement.content}
                </Text>
              </View>
            ))}
          </View>
        )}
      </>
    );
  };

  const renderAdminDashboard = () => {
    if (!dashboard) return null;

    return (
      <>
        {/* Stats Cards */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: '#dbeafe' }]}>
            <Ionicons name="people" size={32} color="#3b82f6" />
            <Text style={styles.statCardValue}>{dashboard.total_employees || 0}</Text>
            <Text style={styles.statCardLabel}>Total Employees</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#dcfce7' }]}>
            <Ionicons name="checkmark-circle" size={32} color="#10b981" />
            <Text style={styles.statCardValue}>{dashboard.today_attendance || 0}</Text>
            <Text style={styles.statCardLabel}>Today Present</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#fef3c7' }]}>
            <Ionicons name="calendar" size={32} color="#f59e0b" />
            <Text style={styles.statCardValue}>{dashboard.pending_leaves || 0}</Text>
            <Text style={styles.statCardLabel}>Pending Leaves</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#e0e7ff' }]}>
            <Ionicons name="document-text" size={32} color="#6366f1" />
            <Text style={styles.statCardValue}>{dashboard.pending_reimbursements || 0}</Text>
            <Text style={styles.statCardLabel}>Pending Requests</Text>
          </View>
        </View>

        {/* Attendance Percentage */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Today's Attendance</Text>
          <View style={styles.attendancePercentageContainer}>
            <Text style={styles.attendancePercentage}>
              {dashboard.attendance_percentage || 0}%
            </Text>
            <Text style={styles.attendancePercentageLabel}>Attendance Rate</Text>
          </View>
        </View>

        {/* Department Stats */}
        {dashboard.department_stats && dashboard.department_stats.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Department Overview</Text>
            {dashboard.department_stats.map((dept: any, index: number) => (
              <View key={index} style={styles.departmentItem}>
                <Text style={styles.departmentName}>{dept.name}</Text>
                <View style={styles.departmentCountBadge}>
                  <Text style={styles.departmentCount}>{dept.count}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.full_name || 'User'}</Text>
        </View>
        <TouchableOpacity style={styles.notificationButton}>
          <Ionicons name="notifications-outline" size={24} color="#374151" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadDashboard} />
        }
      >
        {isAdmin ? renderAdminDashboard() : renderEmployeeDashboard()}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  greeting: {
    fontSize: 14,
    color: '#6b7280',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 4,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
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
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#10b981',
  },
  statLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  leaveBalanceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  leaveBalanceItem: {
    alignItems: 'center',
  },
  leaveBalanceCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaveBalanceValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  leaveBalanceLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  announcementItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  announcementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  announcementTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  announcementContent: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    width: (width - 48) / 2,
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  statCardValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 8,
  },
  statCardLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  attendancePercentageContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  attendancePercentage: {
    fontSize: 56,
    fontWeight: 'bold',
    color: '#10b981',
  },
  attendancePercentageLabel: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 8,
  },
  departmentItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  departmentName: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  departmentCountBadge: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  departmentCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});
