import React, { useEffect, useState, useContext } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Image, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { ThemeContext } from '../constants/ThemeContext';
import { API_URL } from '../constants/Config';

export default function AdminDashboardScreen({ navigation }) {
    const { colors } = useContext(ThemeContext);
    const [pendingUsers, setPendingUsers] = useState([]);
    const [viewMode, setViewMode] = useState('users'); 
    const [loading, setLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedRole, setSelectedRole] = useState('employee');
    const [showReviewModal, setShowReviewModal] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('userToken');
            const headers = { 'x-auth-token': token };
            // Corrected path to /auth/
            const usersRes = await axios.get(`${API_URL}/auth/users/pending`, { headers });
            setPendingUsers(usersRes.data);
        } catch (error) {
            Alert.alert("Error", "Could not fetch pending users.");
        } finally { setLoading(false); }
    };

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', fetchData);
        return unsubscribe;
    }, [navigation]);

    const handleUserAction = async (status) => {
        try {
            const token = await AsyncStorage.getItem('userToken');
            await axios.put(`${API_URL}/auth/users/approve/${selectedUser._id}`, 
                { status, role: selectedRole }, 
                { headers: { 'x-auth-token': token } }
            );
            setShowReviewModal(false);
            fetchData();
            Alert.alert("Success", `User ${status}`);
        } catch (error) { Alert.alert("Error", "Action failed."); }
    };

    const renderUserCard = ({ item }) => (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.userName, { color: colors.text }]}>{item.username}</Text>
            <Text style={{ color: colors.subtext }}>{item.email}</Text>
            <TouchableOpacity 
                style={[styles.reviewBtn, { backgroundColor: colors.primary }]} 
                onPress={() => { setSelectedUser(item); setShowReviewModal(true); }}
            >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Review ID & Approve</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="chevron-back" size={28} color={colors.text} /></TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Admin Panel</Text>
                <View style={{ width: 28 }} />
            </View>

            {loading ? <ActivityIndicator size="large" color={colors.primary} /> : (
                <FlatList data={pendingUsers} keyExtractor={(item) => item._id} renderItem={renderUserCard} contentContainerStyle={{ padding: 20 }} />
            )}

            <Modal visible={showReviewModal} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
                    <ScrollView contentContainerStyle={{ padding: 25 }}>
                        <TouchableOpacity onPress={() => setShowReviewModal(false)} style={{ alignSelf: 'flex-end' }}>
                            <Ionicons name="close-circle" size={36} color={colors.subtext} />
                        </TouchableOpacity>

                        {selectedUser && (
                            <>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>Review Account</Text>
                                <Text style={{ color: colors.subtext }}>Email: {selectedUser.email}</Text>
                                
                                <Text style={styles.label}>ID Proof Provided:</Text>
                                <Image source={{ uri: selectedUser.idProofUrl }} style={styles.idImg} resizeMode="contain" />

                                <Text style={styles.label}>Assign Official Role:</Text>
                                <View style={styles.roleRow}>
                                    {['employee', 'manager', 'admin'].map(r => (
                                        <TouchableOpacity 
                                            key={r} 
                                            style={[styles.roleBtn, selectedRole === r && {backgroundColor: colors.primary}]}
                                            onPress={() => setSelectedRole(r)}
                                        >
                                            <Text style={{color: selectedRole === r ? '#fff' : colors.text}}>{r.toUpperCase()}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={styles.actionRow}>
                                    <TouchableOpacity style={styles.rejectBtn} onPress={() => handleUserAction('Rejected')}><Text style={styles.btnText}>Reject</Text></TouchableOpacity>
                                    <TouchableOpacity style={styles.approveBtn} onPress={() => handleUserAction('Active')}><Text style={styles.btnText}>Approve</Text></TouchableOpacity>
                                </View>
                            </>
                        )}
                    </ScrollView>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, alignItems: 'center' },
    headerTitle: { fontSize: 20, fontWeight: 'bold' },
    card: { padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
    userName: { fontSize: 16, fontWeight: 'bold' },
    reviewBtn: { marginTop: 10, padding: 12, borderRadius: 10, alignItems: 'center' },
    modalTitle: { fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
    label: { marginTop: 20, fontWeight: 'bold', fontSize: 16, color: '#fff' },
    idImg: { width: '100%', height: 300, borderRadius: 15, backgroundColor: '#000', marginTop: 10 },
    roleRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
    roleBtn: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#6366F1' },
    actionRow: { flexDirection: 'row', gap: 15, marginTop: 30 },
    approveBtn: { flex: 1, backgroundColor: '#10B981', height: 55, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    rejectBtn: { flex: 1, backgroundColor: '#EF4444', height: 55, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    btnText: { color: '#fff', fontWeight: 'bold' }
});