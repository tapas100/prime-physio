import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, radius } from '@prime-physio/design-tokens';
import { requireApi, saveAccessToken } from '../src/services/api';
import type { Role } from '@prime-physio/types';

type LoginResponse = { access_token: string; token_type: string; user: { id: string; email: string; full_name: string; role: Role; is_active: boolean } };

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const enter = async () => {
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setLoading(true); setError('');
    try {
      const result = await requireApi().post<LoginResponse>('auth/login', { email: email.trim(), password });
      if (!result.user.is_active) throw new Error('This account is inactive. Contact your clinic administrator.');
      await saveAccessToken(result.access_token);
      router.replace(result.user.role === 'patient' ? '/patient' : result.user.role === 'physiotherapist' ? '/physiotherapist' : '/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check your connection and credentials.');
    } finally { setLoading(false); }
  };
  return <SafeAreaView style={s.page}>
    <View style={s.brand}><Text style={s.mark}>✚</Text><Text style={s.logo}>prime.</Text><Text style={s.sub}>PHYSIOTHERAPY</Text></View>
    <Text style={s.title}>Welcome back</Text>
    <Text style={s.copy}>Sign in to continue to your care workspace.</Text>
    <Text style={s.label}>EMAIL ADDRESS</Text>
    <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.textSecondary} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={s.input}/>
    <Text style={s.label}>PASSWORD</Text>
    <TextInput value={password} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor={colors.textSecondary} secureTextEntry autoCapitalize="none" style={s.input} onSubmitEditing={enter}/>
    {error ? <Text style={s.error}>{error}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{disabled:loading}} onPress={enter} disabled={loading} style={[s.button,loading&&{opacity:.7}]}>
      {loading ? <ActivityIndicator color="#fff"/> : <Text style={s.buttonText}>Sign in</Text>}
    </Pressable>
    <Text style={s.foot}>Use the account credentials provided by your clinic administrator.</Text>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  page:{flex:1,justifyContent:'center',padding:24,backgroundColor:colors.canvas},
  brand:{alignItems:'center',marginBottom:42},
  mark:{backgroundColor:colors.accent,color:'#fff',overflow:'hidden',borderRadius:14,padding:10,fontSize:23},
  logo:{fontSize:28,fontWeight:'800',color:colors.text,marginTop:10,letterSpacing:-1},
  sub:{fontSize:9,letterSpacing:2,color:colors.textSecondary,marginTop:2},
  title:{fontSize:30,fontWeight:'700',color:colors.text,letterSpacing:-.8},
  copy:{color:colors.textSecondary,marginTop:8,marginBottom:30,fontSize:15},
  label:{fontSize:10,fontWeight:'700',letterSpacing:1,color:colors.textSecondary,marginBottom:8,marginTop:16},
  input:{height:52,borderWidth:1,borderColor:colors.border,borderRadius:radius.control,paddingHorizontal:15,color:colors.text,backgroundColor:colors.surface},
  button:{height:52,backgroundColor:colors.accent,borderRadius:radius.control,alignItems:'center',justifyContent:'center',marginTop:26},
  buttonText:{color:'#fff',fontWeight:'700',fontSize:15},
  error:{color:colors.danger,fontSize:12,marginTop:12,lineHeight:18},
  foot:{textAlign:'center',fontSize:11,color:colors.textSecondary,marginTop:18},
});
