import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Input, InputField, Button, ButtonText, Textarea, TextareaInput } from '@gluestack-ui/themed';
import { useAuthStore } from '../../store/authStore';
import { leaveAPI } from '../../services/api';
import { format, addDays } from 'date-fns';

export default function LeavesScreen() {
  const { employeeId, user } = useAuthStore();
  const [leaves, setLeaves] = useState<any[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<any>(null);
  const [pendingLeaves, setPendingLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const isManager = user?.role === 'admin' || user?.role === 'hr_manager' || user?.role === 'dept_manager';

  // Apply leave form
  const [leaveType, setLeaveType] = useState('sick');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [reason, setReason] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    loadData();
  }, [employeeId]);

  const loadData = async () => {
    if (!employeeId) return;

    try {
      setLoading(true);
      const [leavesRes, balanceRes] = await Promise.all([
        leaveAPI.getByEmployee(employeeId),
        leaveAPI.getBalance(employeeId),
      ]);

      setLeaves(leavesRes.data);
      setLeaveBalance(balanceRes.data);

      if (isManager) {
        const pendingRes = await leaveAPI.getPending();
        setPendingLeaves(pendingRes.data);
      }
    } catch (error) {
      console.error('Error loading leaves:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyLeave = async () => {
    if (!employeeId || !reason.trim()) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    const days = Math.ceil(
      (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
    ) + 1;

    if (days <= 0) {
      Alert.alert('Error', 'End date must be after start date');
      return;
    }

    setApplying(true);
    try {
      await leaveAPI.create({
        employee_id: employeeId,
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        days,
        reason,
      });

      Alert.alert('Success', 'Leave request submitted successfully');
      setShowApplyModal(false);
      setReason('');
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to apply leave');
    } finally {
      setApplying(false);
    }
  };

  const handleApproveReject = async (leaveId: string, status: string) => {
    try {
      await leaveAPI.update(leaveId, {
        status,
        approved_by: user?.id || '',
        approval_notes: '',
      });

      Alert.alert('Success', `Leave ${status} successfully`);
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update leave');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return '#10b981';
      case 'rejected':
        return '#ef4444';
      case 'pending':
        return '#f59e0b';
      default:
        return '#6b7280';
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Leave Management</Text>
        <TouchableOpacity
          style={styles.applyButton}
          onPress={() => setShowApplyModal(true)}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* Leave Balance */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Leave Balance</Text>
          <View style={styles.balanceRow}>
            <View style={styles.balanceItem}>
              <View style={[styles.balanceCircle, { backgroundColor: '#10b981' }]}>
                <Text style={styles.balanceValue}>{leaveBalance?.sick_leave || 0}</Text>
              </View>
              <Text style={styles.balanceLabel}>Sick</Text>
            </View>
            <View style={styles.balanceItem}>
              <View style={[styles.balanceCircle, { backgroundColor: '#3b82f6' }]}>
                <Text style={styles.balanceValue}>{leaveBalance?.casual_leave || 0}</Text>
              </View>
              <Text style={styles.balanceLabel}>Casual</Text>
            </View>
            <View style={styles.balanceItem}>
              <View style={[styles.balanceCircle, { backgroundColor: '#8b5cf6' }]}>
                <Text style={styles.balanceValue}>{leaveBalance?.earned_leave || 0}</Text>
              </View>
              <Text style={styles.balanceLabel}>Earned</Text>
            </View>
          </View>
        </View>

        {/* Pending Approvals (for managers) */}
        {isManager && pendingLeaves.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pending Approvals</Text>
            {pendingLeaves.map((leave) => (
              <View key={leave.id} style={styles.leaveItem}>
                <View style={styles.leaveHeader}>
                  <Text style={styles.leaveEmployee}>{leave.employee_name}</Text>
                  <View
                    style={[
                      styles.leaveTypeBadge,
                      { backgroundColor: getStatusColor(leave.leave_type) },
                    ]}
                  >
                    <Text style={styles.leaveTypeText}>{leave.leave_type}</Text>
                  </View>
                </View>
                <Text style={styles.leaveDates}>
                  {leave.start_date} to {leave.end_date} ({leave.days} days)
                </Text>
                <Text style={styles.leaveReason}>{leave.reason}</Text>
                <View style={styles.approvalButtons}>
                  <TouchableOpacity
                    style={[styles.approvalButton, styles.approveButton]}
                    onPress={() => handleApproveReject(leave.id, 'approved')}
                  >
                    <Ionicons name="checkmark" size={20} color="#fff" />
                    <Text style={styles.approvalButtonText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.approvalButton, styles.rejectButton]}
                    onPress={() => handleApproveReject(leave.id, 'rejected')}
                  >
                    <Ionicons name="close" size={20} color="#fff" />
                    <Text style={styles.approvalButtonText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* My Leaves */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>My Leave Requests</Text>
          {leaves.map((leave) => (
            <View key={leave.id} style={styles.leaveItem}>
              <View style={styles.leaveHeader}>
                <View
                  style={[
                    styles.leaveTypeBadge,
                    { backgroundColor: getStatusColor(leave.leave_type) },
                  ]}
                >
                  <Text style={styles.leaveTypeText}>{leave.leave_type}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(leave.status) },
                  ]}
                >
                  <Text style={styles.statusText}>{leave.status}</Text>
                </View>
              </View>
              <Text style={styles.leaveDates}>
                {leave.start_date} to {leave.end_date} ({leave.days} days)
              </Text>
              <Text style={styles.leaveReason}>{leave.reason}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Apply Leave Modal */}
      <Modal
        visible={showApplyModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowApplyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Apply Leave</Text>
              <TouchableOpacity onPress={() => setShowApplyModal(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Leave Type</Text>
                <View style={styles.typeButtons}>
                  {['sick', 'casual', 'earned', 'unpaid'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.typeButton,
                        leaveType === type && styles.typeButtonActive,
                      ]}
                      onPress={() => setLeaveType(type)}
                    >
                      <Text
                        style={[
                          styles.typeButtonText,
                          leaveType === type && styles.typeButtonTextActive,
                        ]}
                      >
                        {type}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Start Date</Text>
                <Input variant="outline" size="md">
                  <InputField value={startDate} onChangeText={setStartDate} />
                </Input>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>End Date</Text>
                <Input variant="outline" size="md">
                  <InputField value={endDate} onChangeText={setEndDate} />
                </Input>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Reason</Text>
                <Textarea size="md">
                  <TextareaInput
                    placeholder="Enter reason for leave"
                    value={reason}
                    onChangeText={setReason}
                  />
                </Textarea>
              </View>

              <Button
                size="lg"
                onPress={handleApplyLeave}
                isDisabled={applying}
                bg="#6366f1"
                mt="$4"
              >
                <ButtonText>{applying ? 'Submitting...' : 'Submit Request'}</ButtonText>
              </Button>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111827',
  },
  applyButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366f1',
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
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  balanceItem: {
    alignItems: 'center',
  },
  balanceCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  balanceLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 8,
  },
  leaveItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  leaveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leaveEmployee: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  leaveTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  leaveTypeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  leaveDates: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  leaveReason: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  approvalButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  approvalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderRadius: 8,
    gap: 6,
  },
  approveButton: {
    backgroundColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
  },
  approvalButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  modalForm: {
    padding: 20,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  typeButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
  },
  typeButtonActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  typeButtonText: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  typeButtonTextActive: {
    color: '#fff',
  },
});
