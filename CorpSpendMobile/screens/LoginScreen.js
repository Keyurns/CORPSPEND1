import React, { useState, useContext } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, 
    KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView, 
    Modal, FlatList 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { ThemeContext } from '../constants/ThemeContext'; 
import { API_URL } from '../constants/Config';

export default function LoginScreen({ navigation }) {
    const { colors } = useContext(ThemeContext); 
    const [isLogin, setIsLogin] = useState(true); 
    const [isLoading, setIsLoading] = useState(false);

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('employee'); 
    const [department, setDepartment] = useState('General');
    const [idProofUri, setIdProofUri] = useState(null);

    const [showRolePicker, setShowRolePicker] = useState(false);
    const [showDeptPicker, setShowDeptPicker] = useState(false);

    const roles = ['employee', 'manager'];
    const departments = ['General', 'Finance', 'Engineering', 'HR', 'Sales'];

    const pickIdProof = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
        });
        if (!result.canceled) setIdProofUri(result.assets[0].uri);
    };

    const handleAuth = async () => {
        if (!email || !password || (!isLogin && !username)) {
            return Alert.alert("Required", "Please fill in all fields.");
        }
        
        setIsLoading(true);
        try {
            if (isLogin) {
                const response = await axios.post(`${API_URL}/auth/login`, { 
                    email: email.trim().toLowerCase(), 
                    password 
                });
                
                const { token, role: userRole, username: userName, profilePicUrl } = response.data;

                // Persistent Storage
                await AsyncStorage.setItem('userToken', token);
                await AsyncStorage.setItem('userRole', userRole);
                await AsyncStorage.setItem('userName', userName);
                if (profilePicUrl) {
                    await AsyncStorage.setItem('userProfilePic', profilePicUrl);
                }

                // Role-Based Navigation
                if (userRole === 'admin') {
                    navigation.replace('AdminDashboard');
                } else if (userRole === 'manager') {
                    navigation.replace('ManagerDashboard');
                } else {
                    navigation.replace('Dashboard');
                }
            } else {
                if (!idProofUri) return Alert.alert("Required", "Please upload ID proof.");

                const formData = new FormData();
                formData.append('username', username.trim());
                formData.append('email', email.trim().toLowerCase());
                formData.append('password', password);
                formData.append('department', department);
                formData.append('role', role);

                const filename = idProofUri.split('/').pop();
                const type = `image/${filename.split('.').pop()}`;
                formData.append('idProof', { uri: idProofUri, name: filename, type });

                await axios.post(`${API_URL}/auth/register`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                Alert.alert("Success", "Account pending approval.", [{ text: "OK", onPress: () => setIsLogin(true) }]);
            }
        } catch (error) {
            Alert.alert("Error", error.response?.data?.msg || "Connection failed.");
        } finally {
            setIsLoading(false);
        }
    };

    const renderDropdown = (label, value, onPress) => (
        <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
            <TouchableOpacity style={[styles.dropdownInput, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onPress}>
                <Text style={{ color: colors.text }}>{value.toUpperCase()}</Text>
                <Ionicons name="chevron-down" size={20} color={colors.subtext} />
            </TouchableOpacity>
        </View>
    );

    const renderPickerModal = (visible, setVisible, data, onSelect, title) => (
        <Modal visible={visible} transparent animationType="fade">
            <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setVisible(false)}>
                <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>Select {title}</Text>
                    <FlatList 
                        data={data}
                        keyExtractor={(item) => item}
                        renderItem={({item}) => (
                            <TouchableOpacity style={[styles.modalItem, { borderBottomColor: colors.border }]} onPress={() => { onSelect(item); setVisible(false); }}>
                                <Text style={{ color: colors.text }}>{item.toUpperCase()}</Text>
                            </TouchableOpacity>
                        )}
                    />
                </View>
            </TouchableOpacity>
        </Modal>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.logoContainer}>
                        <View style={styles.logoCircle}><Ionicons name="flash" size={32} color="#fff" /></View>
                        <Text style={[styles.headerTitle, { color: colors.text }]}>{isLogin ? 'Welcome Back' : 'Create Account'}</Text>
                    </View>

                    {!isLogin && (
                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, {color: colors.text}]}>Username</Text>
                            <TextInput style={[styles.input, {backgroundColor: colors.card, borderColor: colors.border, color: colors.text}]} value={username} onChangeText={setUsername} />
                        </View>
                    )}

                    <View style={styles.inputGroup}>
                        <Text style={[styles.label, {color: colors.text}]}>Email</Text>
                        <TextInput style={[styles.input, {backgroundColor: colors.card, borderColor: colors.border, color: colors.text}]} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                    </View>

                    {!isLogin && renderDropdown("Role", role, () => setShowRolePicker(true))}
                    {!isLogin && renderDropdown("Department", department, () => setShowDeptPicker(true))}
                    
                    {!isLogin && (
                        <TouchableOpacity style={[styles.dropdownInput, { marginBottom: 20, borderStyle: 'dashed', backgroundColor: colors.card, borderColor: colors.border }]} onPress={pickIdProof}>
                            <Text style={{color: idProofUri ? '#10B981' : colors.subtext}}>{idProofUri ? "✓ ID Attached" : "Upload ID Proof"}</Text>
                            <Ionicons name="image" size={20} color={colors.subtext} />
                        </TouchableOpacity>
                    )}

                    <View style={styles.inputGroup}>
                        <Text style={[styles.label, {color: colors.text}]}>Password</Text>
                        <TextInput style={[styles.input, {backgroundColor: colors.card, borderColor: colors.border, color: colors.text}]} value={password} onChangeText={setPassword} secureTextEntry />
                    </View>

                    <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={handleAuth} disabled={isLoading}>
                        {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{isLogin ? "Sign In" : "Get Started"}</Text>}
                    </TouchableOpacity>

                    <TouchableOpacity style={{marginTop: 20}} onPress={() => setIsLogin(!isLogin)}>
                        <Text style={{color: colors.primary, textAlign: 'center'}}>{isLogin ? "Don't have an account? Register" : "Already have an account? Login"}</Text>
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
            {renderPickerModal(showRolePicker, setShowRolePicker, roles, setRole, "Role")}
            {renderPickerModal(showDeptPicker, setShowDeptPicker, departments, setDepartment, "Department")}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 }, scrollContent: { padding: 24 },
    logoContainer: { alignItems: 'center', marginBottom: 30 },
    logoCircle: { width: 64, height: 64, backgroundColor: '#5243F2', borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    headerTitle: { fontSize: 24, fontWeight: '700', marginTop: 15 },
    inputGroup: { marginBottom: 15 }, label: { fontSize: 14, fontWeight: '600', marginBottom: 5 },
    input: { borderWidth: 1, borderRadius: 10, padding: 12 },
    dropdownInput: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderWidth: 1, borderRadius: 10, alignItems: 'center' },
    button: { padding: 15, borderRadius: 10, alignItems: 'center' },
    buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
    modalContent: { borderRadius: 15, padding: 20, borderWidth: 1 },
    modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
    modalItem: { paddingVertical: 15, borderBottomWidth: 0.5 }
});