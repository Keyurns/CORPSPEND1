import React, { useEffect, useState, useContext } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Image, Modal, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { ThemeContext } from '../constants/ThemeContext'; 
import { API_URL } from '../constants/Config';

export default function ManagerDashboardScreen({ navigation }) {
    const { colors, theme, toggleTheme } = useContext(ThemeContext);
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [totalPendingAmount, setTotalPendingAmount] = useState(0);

    // Profile States
    const [username, setUsername] = useState('Manager');
    const [profilePic, setProfilePic] = useState(null);

    // Modal States
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');

    const fetchPending = async (isRefresh = false) => {
        if (!isRefresh) setLoading(true);
        try {
            const token = await AsyncStorage.getItem('userToken');
            const storedName = await AsyncStorage.getItem('userName'); 
            const storedPic = await AsyncStorage.getItem('userProfilePic'); 
            
            if (storedName) setUsername(storedName);
            if (storedPic) setProfilePic(storedPic);

            const res = await axios.get(`${API_URL}/expenses/pending`, {
                headers: { 'x-auth-token': token }
            });
            
            const total = res.data.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
            setExpenses(res.data);
            setTotalPendingAmount(total);
        } catch (error) {
            console.error("Fetch Error:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleLogout = async () => {
        Alert.alert("Logout", "Sign out of your manager account?", [
            { text: "Cancel", style: "cancel" },
            { text: "Logout", style: "destructive", onPress: async () => {
                await AsyncStorage.clear();
                navigation.replace('Login');
            }}
        ]);
    };

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => fetchPending());
        return unsubscribe;
    }, [navigation]);

    const handleAction = async (status) => {
        if (status === 'Rejected' && !rejectionReason.trim()) {
            return Alert.alert("Required", "Please provide a rejection reason.");
        }
        try {
            const token = await AsyncStorage.getItem('userToken');
            await axios.put(`${API_URL}/expenses/review/${selectedExpense._id}`, 
                { status, rejectionReason: status === 'Rejected' ? rejectionReason : 'N/A' }, 
                { headers: { 'x-auth-token': token } }
            );
            setShowModal(false);
            setRejectionReason('');
            fetchPending();
            Alert.alert("Success", `Expense ${status}`);
        } catch (err) {
            Alert.alert("Error", "Failed to update status.");
        }
    };

    const renderHeader = () => (
        <View style={styles.headerContainer}>
            {/* Top Profile Section - Matches Employee UI */}
            <View style={styles.headerRow}>
                <View style={styles.userProfileSection}>
                    <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                        <Image 
                            source={profilePic ? { uri: profilePic } : { uri: 'https://via.placeholder.com/150' }} 
                            style={styles.avatarImg} 
                        />
                    </TouchableOpacity>
                    <View style={styles.welcomeTextColumn}>
                        <Text style={[styles.greeting, { color: colors.text }]}>{username}</Text>
                        <View style={styles.roleBadge}>
                             <Text style={styles.roleText}>MANAGER</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.headerActions}>
                    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.card }]} onPress={toggleTheme}>
                        <Ionicons name={theme === 'light' ? "moon-outline" : "sunny-outline"} size={22} color={colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.card }]} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={22} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Total Budget Card from Screenshot */}
            <View style={styles.budgetCard}>
                <Text style={styles.budgetLabel}>Total Pending Review</Text>
                <Text style={styles.budgetAmount}>₹{totalPendingAmount.toLocaleString('en-IN')}</Text>
            </View>
            
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 25 }]}>Incoming Requests</Text>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top']}>
            <FlatList 
                data={expenses}
                keyExtractor={(item) => item._id}
                ListHeaderComponent={renderHeader}
                renderItem={({ item }) => (
                    <TouchableOpacity 
                        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                        onPress={() => { setSelectedExpense(item); setShowModal(true); }}
                    >
                        <View style={styles.cardMain}>
                            <View>
                                <Text style={[styles.merchantName, { color: colors.text }]}>{item.title}</Text>
                                <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 4 }}>From: {item.requestedBy?.username || 'Keyur'}</Text>
                            </View>
                            <Text style={[styles.amountText, { color: colors.text }]}>₹{item.amount}</Text>
                        </View>
                    </TouchableOpacity>
                )}
                onRefresh={() => fetchPending(true)}
                refreshing={refreshing}
                contentContainerStyle={{ padding: 20 }}
            />

            {/* Review Modal */}
            <Modal visible={showModal} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
                    <ScrollView contentContainerStyle={{ padding: 25 }}>
                        <TouchableOpacity onPress={() => setShowModal(false)} style={styles.modalClose}>
                            <Ionicons name="close-circle" size={36} color={colors.subtext} />
                        </TouchableOpacity>

                        {selectedExpense && (
                            <>
                                <Text style={[styles.modalTitle, { color: colors.text }]}>{selectedExpense.title}</Text>
                                <View style={[styles.aiBadge, { backgroundColor: selectedExpense.isFlagged ? '#fee2e2' : '#dcfce7' }]}>
                                    <Text style={{ color: selectedExpense.isFlagged ? '#b91c1c' : '#166534', fontWeight: 'bold' }}>
                                        {selectedExpense.isFlagged ? "⚠️ AI ANOMALY" : "✅ AI VERIFIED"}
                                    </Text>
                                </View>
                                <Image source={{ uri: selectedExpense.receiptUrl }} style={styles.receiptImg} resizeMode="contain" />
                                <TextInput 
                                    style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
                                    placeholder="Rejection Reason..."
                                    placeholderTextColor={colors.subtext}
                                    value={rejectionReason}
                                    onChangeText={setRejectionReason}
                                    multiline
                                />
                                <View style={styles.btnRow}>
                                    <TouchableOpacity style={[styles.actionBtn, {backgroundColor: '#ef4444'}]} onPress={() => handleAction('Rejected')}>
                                        <Text style={styles.btnText}>Reject</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.actionBtn, {backgroundColor: '#10b981'}]} onPress={() => handleAction('Approved')}>
                                        <Text style={styles.btnText}>Approve</Text>
                                    </TouchableOpacity>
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
    container: { flex: 1 },
    headerContainer: { marginBottom: 10 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    userProfileSection: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatarImg: { width: 50, height: 50, borderRadius: 25 },
    welcomeTextColumn: { justifyContent: 'center' },
    greeting: { fontSize: 18, fontWeight: 'bold' },
    roleBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 2, alignSelf: 'flex-start' },
    roleText: { fontSize: 10, fontWeight: 'bold', color: '#1D4ED8' },
    headerActions: { flexDirection: 'row', gap: 10 },
    iconBtn: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    budgetCard: { backgroundColor: '#6366F1', borderRadius: 24, padding: 25 },
    budgetLabel: { color: '#fff', opacity: 0.8, fontSize: 14 },
    budgetAmount: { color: '#fff', fontSize: 32, fontWeight: 'bold', marginTop: 8 },
    sectionTitle: { fontSize: 20, fontWeight: 'bold' },
    card: { padding: 20, borderRadius: 18, marginBottom: 12, borderWidth: 1 },
    cardMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    merchantName: { fontSize: 17, fontWeight: 'bold' },
    amountText: { fontSize: 17, fontWeight: 'bold' },
    modalClose: { alignSelf: 'flex-end' },
    modalTitle: { fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
    aiBadge: { padding: 10, borderRadius: 8, marginBottom: 20, alignSelf: 'flex-start' },
    receiptImg: { width: '100%', height: 350, borderRadius: 15, backgroundColor: '#000', marginBottom: 20 },
    input: { height: 80, borderRadius: 12, padding: 15, marginBottom: 20, borderWidth: 1, textAlignVertical: 'top' },
    btnRow: { flexDirection: 'row', gap: 15 },
    actionBtn: { flex: 1, height: 55, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});