import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@prime-physio/design-tokens';
import { requireApi } from '../../src/services/api';
import { PrimeButton } from '../../src/components/PrimeButton';

type Patient = { id: string; full_name: string; email: string; phone?: string | null; is_active: boolean };
type Physiotherapist = { id: string; full_name: string; email: string; specialization?: string | null; is_active: boolean };
type Appointment = {
  id: string; patient_id: string; physiotherapist_id: string;
  scheduled_start: string; scheduled_end: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
};
type FormMode = 'create' | 'edit';
type AppointmentDetail = Appointment & { session_summary?: { performed: string; observations?: string | null; patient_response?: string | null; additional_notes?: string | null; performed_by_id: string; created_at: string } | null };
const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (value: Date) => `${value.getFullYear()}-${pad(value.getMonth()+1)}-${pad(value.getDate())}`;
const localTime = (value: Date) => `${pad(value.getHours())}:${pad(value.getMinutes())}`;
const toIso = (date: string, time: string) => {
  const parsed = new Date(`${date}T${time}:00`);
  if (Number.isNaN(parsed.getTime())) throw new Error('Enter a valid date and time.');
  return parsed.toISOString();
};
const parseApiDate = (value: string) => new Date(/(?:Z|[+-]\\d{2}:?\\d{2})$/.test(value) ? value : `${value}Z`);
const prettyDate = (value: string) => parseApiDate(value).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const prettyTime = (value: string) => parseApiDate(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const statusLabel: Record<Appointment['status'], string> = {
  scheduled: 'Scheduled', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled',
};
const statusColor: Record<Appointment['status'], string> = {
  scheduled: colors.info, in_progress: colors.warning, completed: colors.success, cancelled: colors.danger,
};

export default function AdminAppointments() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [physios, setPhysios] = useState<Physiotherapist[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | Appointment['status']>('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<AppointmentDetail | null>(null);
  const [mode, setMode] = useState<FormMode>('create');
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [patientId, setPatientId] = useState('');
  const [physioId, setPhysioId] = useState('');
  const [date, setDate] = useState(localDate(new Date()));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:45');

  const patientMap = useMemo(() => new Map(patients.map(item => [item.id, item])), [patients]);
  const physioMap = useMemo(() => new Map(physios.map(item => [item.id, item])), [physios]);
  const visibleAppointments = useMemo(
    () => appointments.filter(item => filter === 'all' || item.status === filter),
    [appointments, filter],
  );

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const client = requireApi();
      const [appointmentRows, patientRows, physioRows] = await Promise.all([
        client.get<Appointment[]>('appointments'),
        client.get<Patient[]>('patients'),
        client.get<Physiotherapist[]>('physiotherapists'),
      ]);
      setAppointments(appointmentRows);
      setPatients(patientRows.filter(item => item.is_active));
      setPhysios(physioRows.filter(item => item.is_active));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));

  const openCreate = () => {
    setMode('create'); setEditing(null);
    setPatientId(patients[0]?.id ?? ''); setPhysioId(physios[0]?.id ?? '');
    setDate(localDate(new Date())); setStartTime('10:00'); setEndTime('10:45');
    setModalVisible(true);
  };
  const openAppointment = async (item: Appointment) => {
    setDetailVisible(true); setDetailLoading(true); setSelectedDetail(null);
    try { setSelectedDetail(await requireApi().get<AppointmentDetail>(`appointments/${item.id}`)); }
    catch (err) { setDetailVisible(false); Alert.alert('Unable to load appointment', err instanceof Error ? err.message : 'Please try again.'); }
    finally { setDetailLoading(false); }
  };

  const openEdit = (item: Appointment) => {
    if (item.status !== 'scheduled') {
      Alert.alert('Appointment locked', 'Only scheduled appointments can be rescheduled or reassigned.');
      return;
    }
    const start = parseApiDate(item.scheduled_start);
    const end = item.scheduled_end ? parseApiDate(item.scheduled_end) : new Date(start.getTime() + 45 * 60000);
    setMode('edit'); setEditing(item); setPatientId(item.patient_id); setPhysioId(item.physiotherapist_id);
    setDate(localDate(start)); setStartTime(localTime(start)); setEndTime(localTime(end));
    setModalVisible(true);
  };

  const saveAppointment = async () => {
    if (!patientId || !physioId) {
      Alert.alert('Missing assignment', 'Select both a patient and a physiotherapist.');
      return;
    }
    setSaving(true);
    try {
      const body = {
        patient_id: patientId,
        physiotherapist_id: physioId,
        scheduled_start: toIso(date, startTime),
        scheduled_end: toIso(date, endTime),
      };
      if (new Date(body.scheduled_end) <= new Date(body.scheduled_start)) {
        throw new Error('End time must be after start time.');
      }
      const client = requireApi();
      if (mode === 'create') await client.post<Appointment>('appointments', body);
      else if (editing) await client.patch<Appointment>(`appointments/${editing.id}`, body);
      setModalVisible(false);
      await loadData(true);
      Alert.alert(mode === 'create' ? 'Appointment created' : 'Appointment updated', 'The clinic schedule has been refreshed.');
    } catch (err) {
      Alert.alert('Could not save appointment', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const cancelAppointment = (item: Appointment) => {
    Alert.alert('Cancel appointment?', 'This appointment will be marked as cancelled.', [
      { text: 'Keep appointment', style: 'cancel' },
      { text: 'Cancel appointment', style: 'destructive', onPress: async () => {
        try {
          await requireApi().post<Appointment>(`appointments/${item.id}/cancel`, {});
          await loadData(true);
        } catch (err) {
          Alert.alert('Cancellation failed', err instanceof Error ? err.message : 'Please try again.');
        }
      }},
    ]);
  };

  const renderAppointment = ({ item }: { item: Appointment }) => {
    const patient = patientMap.get(item.patient_id);
    const physio = physioMap.get(item.physiotherapist_id);
    return <Pressable style={s.card} onPress={() => { void openAppointment(item); }}> 
      <View style={s.cardTop}>
        <View style={s.dateIcon}><Ionicons name="calendar-outline" size={18} color={colors.accent}/></View>
        <View style={{ flex: 1 }}>
          <Text style={s.date}>{prettyDate(item.scheduled_start)}</Text>
          <Text style={s.time}>{prettyTime(item.scheduled_start)}{item.scheduled_end ? ` – ${prettyTime(item.scheduled_end)}` : ''}</Text>
        </View>
        <View style={[s.status, { backgroundColor: statusColor[item.status] + '18' }]}>
          <Text style={[s.statusText, { color: statusColor[item.status] }]}>{statusLabel[item.status]}</Text>
        </View>
      </View>
      <View style={s.divider}/>
      <Text style={s.patientName}>{patient?.full_name ?? 'Patient'}</Text>
      <Text style={s.meta}>{physio?.full_name ?? 'Physiotherapist not available'}</Text>
      <View style={s.cardActions}>
        <Text style={s.tapHint}>{item.status === 'scheduled' ? 'Tap to reschedule or reassign' : 'View appointment'}</Text>
        {item.status === 'scheduled' && <Pressable hitSlop={10} onPress={event => { event.stopPropagation(); cancelAppointment(item); }}>
          <Text style={s.cancelText}>Cancel</Text>
        </Pressable>}
      </View>
    </Pressable>;
  };

  return <SafeAreaView style={s.page}>
    <View style={s.header}>
      <View>
        <Text style={s.kicker}>CLINIC SCHEDULE</Text>
        <Text style={s.title}>Appointments</Text>
        <Text style={s.subtitle}>{appointments.length} total appointments</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={openCreate} style={s.addButton}>
        <Ionicons name="add" size={21} color="#fff}/><Text style={s.addText}>New</Text>
      </Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
      {(['all','scheduled','in_progress','completed','cancelled'] as const).map(key =>
        <Pressable key={key} onPress={() => setFilter(key)} style={[s.filter, filter === key && s.filterActive]}>
          <Text style={[s.filterText, filter === key && s.filterTextActive]}>{key === 'all' ? 'All' : statusLabel[key]}</Text>
        </Pressable>
      )}
    </ScrollView>
    {error ? <View style={s.errorBox}><Text style={s.errorText}>{error}</Text><PrimeButton label="Retry" onPress={() => void loadData()}/></View> : null}
    {loading ? <View style={s.center}><ActivityIndicator size="large" color={colors.accent}/><Text style={s.emptyText}>Loading clinic schedule…</Text></View> :
      <FlatList
        data={visibleAppointments}
        keyExtractor={item => item.id}
        renderItem={renderAppointment}
        contentContainerStyle={visibleAppointments.length ? s.list : s.emptyList}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadData(true); }} tintColor={colors.accent}/>}
        ListEmptyComponent={<View style={s.center}><Ionicons name="calendar-clear-outline" size={34} color={colors.textSecondary}/><Text style={s.emptyTitle}>No appointments found</Text><Text style={s.emptyText}>Create an appointment to add it to the clinic schedule.</Text></View>}
      />
    }
    <Modal visible={detailVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetailVisible(false)}>
      <SafeAreaView style={s.modalPage}>
        <View style={s.modalHeader}>
          <View><Text style={s.kicker}>APPOINTMENT DETAILS</Text><Text style={s.modalTitle}>Booking overview</Text></View>
          <Pressable onPress={() => setDetailVisible(false)} style={s.closeButton}><Ionicons name="close" size={22} color={colors.text}/></Pressable>
        </View>
        {detailLoading ? <View style={s.center}><ActivityIndicator color={colors.accent}/><Text style={s.emptyText}>Loading appointment…</Text></View> : selectedDetail ? <ScrollView contentContainerStyle={s.form}>
          <View style={s.detailCard}>
            <Text style={s.fieldLabel}>STATUS</Text>
            <View style={[s.status,{backgroundColor:statusColor[selectedDetail.status]+'18',alignSelf:'flex-start'}]}><Text style={[s.statusText,{color:statusColor[selectedDetail.status]}]}>{statusLabel[selectedDetail.status]}</Text></View>
            <Text style={s.fieldLabel}>DATE & TIME</Text>
            <Text style={s.detailValue}>{prettyDate(selectedDetail.scheduled_start)}</Text>
            <Text style={s.detailMeta}>{prettyTime(selectedDetail.scheduled_start)}{selectedDetail.scheduled_end ? ` – ${prettyTime(selectedDetail.scheduled_end)}` : ''}</Text>
            <Text style={s.fieldLabel}>PATIENT</Text>
            <Text style={s.detailValue}>{patientMap.get(selectedDetail.patient_id)?.full_name ?? 'Patient'}</Text>
            <Text style={s.detailMeta}>{patientMap.get(selectedDetail.patient_id)?.email ?? ''}</Text>
            <Text style={s.fieldLabel}>PHYSIOTHERAPIST</Text>
            <Text style={s.detailValue}>{physioMap.get(selectedDetail.physiotherapist_id)?.full_name ?? 'Physiotherapist'}</Text>
          </View>
          {selectedDetail.session_summary ? <View style={s.detailCard}>
            <Text style={s.sectionTitle}>Session summary</Text>
            <Text style={s.fieldLabel}>PERFORMED</Text><Text style={s.detailBody}>{selectedDetail.session_summary.performed}</Text>
            {selectedDetail.session_summary.observations ? <><Text style={s.fieldLabel}>OBSERVATIONS</Text><Text style={s.detailBody}>{selectedDetail.session_summary.observations}</Text></> : null}
            {selectedDetail.session_summary.patient_response ? <><Text style={s.fieldLabel}>PATIENT RESPONSE</Text><Text style={s.detailBody}>{selectedDetail.session_summary.patient_response}</Text></> : null}
            {selectedDetail.session_summary.additional_notes ? <><Text style={s.fieldLabel}>ADDITIONAL NOTES</Text><Text style={s.detailBody}>{selectedDetail.session_summary.additional_notes}</Text></> : null}
          </View> : null}
          {selectedDetail.status === 'scheduled' ? <View style={{gap:10}}>
            <PrimeButton label="Reschedule or reassign" onPress={() => { setDetailVisible(false); openEdit(selectedDetail); }}/>
            <PrimeButton label="Cancel appointment" variant="secondary" onPress={() => { setDetailVisible(false); cancelAppointment(selectedDetail); }}/>
          </View> : null}
        </ScrollView> : null}
      </SafeAreaView>
    </Modal>
    <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
      <SafeAreaView style={s.modalPage}>
        <View style={s.modalHeader}>
          <View><Text style={s.kicker}>{mode === 'create' ? 'NEW BOOKING' : 'MANAGE BOOKING'}</Text><Text style={s.modalTitle}>{mode === 'create' ? 'Create appointment' : 'Reschedule appointment'}</Text></View>
          <Pressable onPress={() => setModalVisible(false)} style={s.closeButton}><Ionicons name="close" size={22} color={colors.text}/></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
          <Text style={s.fieldLabel}>PATIENT</Text>
          {patients.length ? patients.map(item => <Pressable key={item.id} onPress={() => setPatientId(item.id)} style={[s.option, patientId === item.id && s.optionSelected]}><View style={s.avatar}><Text style={s.avatarText}>{item.full_name.split(' ').map(x => x[0]).slice(0,2).join('').toUpperCase()}</Text></View><View style={{flex:1}}><Text style={s.optionName}>{item.full_name}</Text><Text style={s.optionMeta}>{item.email}</Text></View><Ionicons name={patientId === item.id ? 'radio-button-on' : 'radio-button-off'} size={20} color={patientId === item.id ? colors.accent : colors.textSecondary}/></Pressable>) : <Text style={s.helper}>No active patients found. Add a patient first.</Text>}
          <Text style={s.fieldLabel}>PHYSIOTHERAPIST</Text>
          {physios.length ? physios.map(item => <Pressable key={item.id} onPress={() => setPhysioId(item.id)} style={[s.option, physioId === item.id && s.optionSelected]}><View style={s.avatar}><Ionicons name="medkit-outline" size={17} color={colors.accent}/></View><View style={{flex:1}}><Text style={s.optionName}>{item.full_name}</Text><Text style={s.optionMeta}>{item.specialization || item.email}</Text></View><Ionicons name={physioId === item.id ? 'radio-button-on' : 'radio-button-off'} size={20} color={physioId === item.id ? colors.accent : colors.textSecondary}/></Pressable>) : <Text style={s.helper}>No active physiotherapists found. Create a physiotherapist account first.</Text>}
          <Text style={s.fieldLabel}>APPOINTMENT DATE</Text>
          <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" style={s.input}/>
          <View style={s.timeRow}>
            <View style={{flex:1}}><Text style={s.fieldLabel}>START TIME</Text><TextInput value={startTime} onChangeText={setStartTime} placeholder="10:00" style={s.input} keyboardType="numbers-and-punctuation"/></View>
            <View style={{flex:1}}><Text style={s.fieldLabel}>END TIME</Text><TextInput value={endTime} onChangeText={setEndTime} placeholder="10:45" style={s.input} keyboardType="numbers-and-punctuation"/></View>
          </View>
          <Text style={s.helper}>Times use your device's local timezone. The backend prevents overlapping appointments for the same physiotherapist.</Text>
          <PrimeButton label={mode === 'create' ? 'Create appointment' : 'Save changes'} onPress={saveAppointment} loading={saving} disabled={!patients.length || !physios.length}/>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:colors.canvas,paddingHorizontal:20,paddingTop:18},
  header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:18},
  kicker:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:colors.accent},
  title:{fontSize:29,fontWeight:'800',color:colors.text,marginTop:7},
  subtitle:{fontSize:12,color:colors.textSecondary,marginTop:5},
  addButton:{backgroundColor:colors.accent,borderRadius:radius.control,paddingHorizontal:15,height:44,flexDirection:'row',alignItems:'center',gap:5},
  addText:{color:'#fff',fontWeight:'700',fontSize:13},
  filters:{gap:8,paddingBottom:14},
  filter:{paddingHorizontal:14,paddingVertical:9,borderRadius:30,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface},
  filterActive:{backgroundColor:colors.accentSoft,borderColor:colors.accent},
  filterText:{fontSize:11,fontWeight:'700',color:colors.textSecondary},
  filterTextActive:{color:colors.accent},
  list:{paddingTop:3,paddingBottom:24},
  card:{backgroundColor:colors.surface,borderRadius:radius.card,borderWidth:1,borderColor:colors.border,padding:15,marginBottom:11},
  cardTop:{flexDirection:'row',alignItems:'center',gap:10},
  dateIcon:{width:38,height:38,borderRadius:12,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},
  date:{fontSize:12,fontWeight:'700',color:colors.text},
  time:{fontSize:12,color:colors.textSecondary,marginTop:3},
  status:{paddingHorizontal:9,paddingVertical:6,borderRadius:20},
  statusText:{fontSize:10,fontWeight:'800'},
  divider:{height:1,backgroundColor:colors.border,marginVertical:13},
  patientName:{fontSize:16,fontWeight:'800',color:colors.text},
  meta:{fontSize:12,color:colors.textSecondary,marginTop:4},
  cardActions:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:13},
  tapHint:{fontSize:10,color:colors.textSecondary},
  cancelText:{fontSize:11,fontWeight:'800',color:colors.danger,padding:4},
  center:{alignItems:'center',justifyContent:'center',padding:30,gap:10},
  emptyList:{flexGrow:1,justifyContent:'center'},
  emptyTitle:{fontSize:16,fontWeight:'800',color:colors.text,marginTop:6},
  emptyText:{fontSize:12,color:colors.textSecondary,textAlign:'center',lineHeight:18},
  errorBox:{padding:14,borderWidth:1,borderColor:colors.danger,borderRadius:14,backgroundColor:colors.surface,gap:10,marginBottom:12},
  errorText:{fontSize:12,color:colors.danger},
  modalPage:{flex:1,backgroundColor:colors.canvas},
  modalHeader:{paddingHorizontal:20,paddingVertical:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:colors.border},
  modalTitle:{fontSize:22,fontWeight:'800',color:colors.text,marginTop:5},
  closeButton:{width:38,height:38,borderRadius:19,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},
  form:{padding:20,paddingBottom:36},
  detailCard:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.card,padding:16,marginBottom:14},
  detailValue:{fontSize:15,fontWeight:'800',color:colors.text},
  detailMeta:{fontSize:12,color:colors.textSecondary,marginTop:4},
  detailBody:{fontSize:13,color:colors.text,lineHeight:20},
  sectionTitle:{fontSize:17,fontWeight:'800',color:colors.text,marginBottom:4},
  fieldLabel:{fontSize:10,fontWeight:'800',letterSpacing:1,color:colors.textSecondary,marginTop:17,marginBottom:9},
  option:{flexDirection:'row',alignItems:'center',gap:10,padding:11,borderRadius:13,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,marginBottom:7},
  optionSelected:{borderColor:colors.accent,backgroundColor:colors.accentSoft},
  avatar:{width:34,height:34,borderRadius:11,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},
  avatarText:{fontSize:10,fontWeight:'800',color:colors.accent},
  optionName:{fontSize:12,fontWeight:'700',color:colors.text},
  optionMeta:{fontSize:10,color:colors.textSecondary,marginTop:3},
  input:{height:48,borderWidth:1,borderColor:colors.border,borderRadius:radius.control,paddingHorizontal:13,backgroundColor:colors.surface,color:colors.text,fontSize:14},
  timeRow:{flexDirection:'row',gap:12},
  helper:{fontSize:11,color:colors.textSecondary,lineHeight:17,marginTop:10,marginBottom:8},
});
