import {useCallback,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Modal,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {colors,radius} from '@prime-physio/design-tokens';
import {requireApi} from '../../src/services/api';
import {PrimeButton} from '../../src/components/PrimeButton';

type Physio={id:string;email:string;full_name:string;phone:string|null;specialization:string|null;license_number:string|null;is_active:boolean};
type FormMode='create'|'edit';
export default function Physiotherapists(){
 const [items,setItems]=useState<Physio[]>([]),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [visible,setVisible]=useState(false),[mode,setMode]=useState<FormMode>('create'),[selected,setSelected]=useState<Physio|null>(null);
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[phone,setPhone]=useState(''),[specialization,setSpecialization]=useState(''),[license,setLicense]=useState('');
 const load=useCallback(async()=>{setError('');try{setItems(await requireApi().get<Physio[]>('physiotherapists'));}catch(e){setError(e instanceof Error?e.message:'Unable to load physiotherapists.');}finally{setLoading(false);setRefreshing(false);}},[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 const openCreate=()=>{setMode('create');setSelected(null);setName('');setEmail('');setPassword('');setPhone('');setSpecialization('');setLicense('');setVisible(true);};
 const openEdit=(p:Physio)=>{setMode('edit');setSelected(p);setName(p.full_name);setEmail(p.email);setPassword('');setPhone(p.phone??'');setSpecialization(p.specialization??'');setLicense(p.license_number??'');setVisible(true);};
 const save=async()=>{if(!name.trim()||!email.trim()||(mode==='create'&&password.length<12)){Alert.alert('Check details',mode==='create'?'Enter name, email and a password with at least 12 characters.':'Enter name and email.');return;}
 setSaving(true);try{const body={full_name:name.trim(),email:email.trim(),phone:phone.trim()||null,specialization:specialization.trim()||null,license_number:license.trim()||null,...(mode==='create'?{password}:{})};
 if(mode==='create')await requireApi().post<Physio>('physiotherapists',body);else if(selected)await requireApi().patch<Physio>(`physiotherapists/${selected.id}`,body);
 setVisible(false);await load();Alert.alert(mode==='create'?'Account created':'Profile updated',mode==='create'?'Share the temporary password securely with the physiotherapist.':'Physiotherapist details have been updated.');
 }catch(e){Alert.alert('Unable to save',e instanceof Error?e.message:'Please try again.');}finally{setSaving(false);}};
 const toggleActive=(p:Physio)=>Alert.alert(p.is_active?'Deactivate account?':'Reactivate account?',p.is_active?'This physiotherapist will no longer be available for new appointments.':'This account will become active again.',[{text:'Back',style:'cancel'},{text:p.is_active?'Deactivate':'Reactivate',style:p.is_active?'destructive':'default',onPress:async()=>{try{await requireApi().patch<Physio>(`physiotherapists/${p.id}`,{is_active:!p.is_active});await load();}catch(e){Alert.alert('Update failed',e instanceof Error?e.message:'Please try again.');}}}]);
 return <SafeAreaView style={s.page}>
  <View style={s.header}><View><Text style={s.kicker}>CLINICAL TEAM</Text><Text style={s.title}>Physiotherapists</Text><Text style={s.sub}>{items.length} team members</Text></View><Pressable onPress={openCreate} style={s.add}><Ionicons name="add" size={20} color="#fff"/><Text style={s.addText}>Add</Text></Pressable></View>
  {error?<View style={s.error}><Text style={s.errorText}>{error}</Text><PrimeButton label="Retry" onPress={()=>{setLoading(true);void load();}}/></View>:null}
  {loading?<View style={s.center}><ActivityIndicator color={colors.accent}/><Text style={s.meta}>Loading team…</Text></View>:<FlatList data={items} keyExtractor={x=>x.id} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);void load();}}/>} contentContainerStyle={{paddingTop:16,paddingBottom:24,flexGrow:items.length?0:1}} ListEmptyComponent={<View style={s.center}><Ionicons name="people-outline" size={34} color={colors.textSecondary}/><Text style={s.name}>No physiotherapists yet</Text><Text style={s.meta}>Add a team member to start assigning appointments.</Text></View>} renderItem={({item})=><Pressable onPress={()=>openEdit(item)} style={s.card}>
   <View style={s.row}><View style={s.avatar}><Ionicons name="medkit-outline" size={20} color={colors.accent}/></View><View style={{flex:1}}><Text style={s.name}>{item.full_name}</Text><Text style={s.meta}>{item.email}</Text></View><View style={[s.pill,{backgroundColor:item.is_active?colors.success+'18':colors.danger+'18'}]}><Text style={[s.pillText,{color:item.is_active?colors.success:colors.danger}]}>{item.is_active?'Active':'Inactive'}</Text></View></View>
   <Text style={s.special}>{item.specialization||'Specialization not added'}</Text><Text style={s.meta}>{item.phone||'No phone'}{item.license_number?'  •  '+item.license_number:''}</Text>
   <View style={s.actions}><Text style={s.edit}>Edit profile</Text><Pressable hitSlop={10} onPress={e=>{e.stopPropagation();toggleActive(item);}}><Text style={[s.edit,{color:item.is_active?colors.danger:colors.success}]}>{item.is_active?'Deactivate':'Reactivate'}</Text></Pressable></View>
  </Pressable>}/>}
  <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setVisible(false)}><SafeAreaView style={s.modal}>
   <View style={s.modalHead}><View><Text style={s.kicker}>{mode==='create'?'NEW TEAM MEMBER':'TEAM PROFILE'}</Text><Text style={s.modalTitle}>{mode==='create'?'Add physiotherapist':'Edit physiotherapist'}</Text></View><Pressable onPress={()=>setVisible(false)} style={s.close}><Ionicons name="close" size={22} color={colors.text}/></Pressable></View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
    <Text style={s.label}>FULL NAME *</Text><TextInput value={name} onChangeText={setName} placeholder="Dr. Full Name" style={s.input}/>
    <Text style={s.label}>EMAIL ADDRESS *</Text><TextInput value={email} onChangeText={setEmail} placeholder="name@clinic.com" keyboardType="email-address" autoCapitalize="none" style={s.input}/>
    {mode==='create'?<><Text style={s.label}>TEMPORARY PASSWORD *</Text><TextInput value={password} onChangeText={setPassword} placeholder="Minimum 12 characters" secureTextEntry style={s.input}/><Text style={s.helper}>The password is stored as a secure hash. Share it with the team member through a secure channel.</Text></>:null}
    <Text style={s.label}>PHONE</Text><TextInput value={phone} onChangeText={setPhone} placeholder="Phone number" keyboardType="phone-pad" style={s.input}/>
    <Text style={s.label}>SPECIALIZATION</Text><TextInput value={specialization} onChangeText={setSpecialization} placeholder="e.g. Sports rehabilitation" style={s.input}/>
    <Text style={s.label}>LICENSE NUMBER</Text><TextInput value={license} onChangeText={setLicense} placeholder="Professional registration number" style={s.input}/>
    <PrimeButton label={mode==='create'?'Create account':'Save changes'} onPress={save} loading={saving}/>
   </ScrollView>
  </SafeAreaView></Modal>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:colors.canvas,padding:20,paddingTop:26},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},kicker:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:colors.accent},title:{fontSize:28,fontWeight:'800',color:colors.text,marginTop:7},sub:{fontSize:12,color:colors.textSecondary,marginTop:4},add:{height:42,paddingHorizontal:14,borderRadius:radius.control,backgroundColor:colors.accent,flexDirection:'row',alignItems:'center',gap:4},addText:{fontSize:13,fontWeight:'800',color:'#fff'},card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.card,padding:15,marginBottom:10},row:{flexDirection:'row',alignItems:'center',gap:10},avatar:{width:40,height:40,borderRadius:13,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},name:{fontSize:15,fontWeight:'800',color:colors.text},meta:{fontSize:11,color:colors.textSecondary,marginTop:4},special:{fontSize:12,fontWeight:'700',color:colors.text,marginTop:14},pill:{paddingHorizontal:9,paddingVertical:5,borderRadius:20},pillText:{fontSize:10,fontWeight:'800'},actions:{borderTopWidth:1,borderTopColor:colors.border,marginTop:13,paddingTop:11,flexDirection:'row',justifyContent:'space-between'},edit:{fontSize:11,fontWeight:'800',color:colors.accent},center:{flex:1,alignItems:'center',justifyContent:'center',gap:10,padding:25},error:{padding:14,borderWidth:1,borderColor:colors.danger,borderRadius:14,marginTop:15,gap:10},errorText:{fontSize:12,color:colors.danger},modal:{flex:1,backgroundColor:colors.canvas},modalHead:{padding:20,borderBottomWidth:1,borderBottomColor:colors.border,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},modalTitle:{fontSize:22,fontWeight:'800',color:colors.text,marginTop:5},close:{width:38,height:38,borderRadius:19,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},form:{padding:20,paddingBottom:35},label:{fontSize:10,fontWeight:'800',letterSpacing:1,color:colors.textSecondary,marginTop:17,marginBottom:8},input:{height:48,borderWidth:1,borderColor:colors.border,borderRadius:radius.control,paddingHorizontal:13,backgroundColor:colors.surface,color:colors.text,fontSize:14},helper:{fontSize:11,color:colors.textSecondary,lineHeight:17,marginTop:8,marginBottom:4}
});
