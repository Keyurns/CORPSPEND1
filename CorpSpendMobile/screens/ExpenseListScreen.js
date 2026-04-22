import React, { useEffect, useState, useContext } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ThemeContext } from '../constants/ThemeContext'; 
import { API_URL } from '../constants/Config';

export default function ExpenseListScreen({ navigation }) {
    const { theme, toggleTheme, colors } = useContext(ThemeContext);
    const [expenses, setExpenses] = useState([]);
    const [role, setRole] = useState('employee');
    const [username, setUsername] = useState('User');
    const [profilePic, setProfilePic] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [totalSpent, setTotalSpent] = useState(0);

    const fetchExpenses = async (isRefresh = false) => {
        if (!isRefresh) setLoading(true);
        try {
            const token = await AsyncStorage.getItem('userToken');
            const storedRole = await AsyncStorage.getItem('userRole');
            const storedName = await AsyncStorage.getItem('userName'); 
            const storedPic = await AsyncStorage.getItem('userProfilePic'); 
            
            setRole(storedRole || 'employee');
            if (storedName) setUsername(storedName);
            if (storedPic) setProfilePic(storedPic);

            const res = await axios.get(`${API_URL}/expenses`, {
                headers: { 'x-auth-token': token }
            });
            
            const validExpenses = res.data.filter(e => e.status !== 'Rejected');
            const total = validExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
            
            setExpenses(res.data);
            setTotalSpent(total);
        } catch (error) {
            if (error.response?.status === 401) navigation.replace('Login');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleLogout = async () => {
        Alert.alert("Logout", "Sign out of your account?", [
            { text: "Cancel", style: "cancel" },
            { text: "Logout", style: "destructive", onPress: async () => {
                await AsyncStorage.clear();
                navigation.replace('Login');
            }}
        ]);
    };

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => fetchExpenses());
        return unsubscribe;
    }, [navigation]);

    const renderDashboardHeader = () => (
        <View style={styles.headerContainer}>
            <View style={styles.headerRow}>
                <View style={styles.userProfileSection}>
                    <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
                        <Image source={profilePic ? { uri: profilePic } : { uri: 'https://via.placeholder.com/150' }} style={styles.avatarImg} />
                    </TouchableOpacity>
                    <View style={styles.welcomeTextColumn}>
                        <Text style={[styles.greeting, { color: colors.text }]}>{username}</Text>
                        <View style={[styles.roleBadge, { backgroundColor: role === 'admin' ? '#F3E8FF' : '#DBEAFE' }]}>
                             <Text style={[styles.roleText, { color: role === 'admin' ? '#7E22CE' : '#1D4ED8' }]}>{role.toUpperCase()}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.headerActions}>
                    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.card }]} onPress={toggleTheme}>
                        <Ionicons name={theme === 'light' ? "moon-outline" : "sunny-outline"} size={22} color={colors.text} />
                    </TouchableOpacity>
                    {/* 🛡️ ADMIN SHIELD */}
                    {role === 'admin' && (
                        <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.primary + '20' }]} onPress={() => navigation.navigate('AdminDashboard')}>
                            <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
                        </TouchableOpacity>
                    )}
                    {/* ➕ ADD EXPENSE */}
                    {role === 'employee' && (
                        <TouchableOpacity style={styles.addButton} onPress={() => navigation.navigate('AddExpense')}>
                            <Ionicons name="add" size={26} color="#fff" />
                        </TouchableOpacity>
                    )}
                    {/* 🚪 LOGOUT */}
                    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.card }]} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={22} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.budgetCard}>
                <Text style={styles.budgetLabel}>Monthly Spending</Text>
                <Text style={styles.budgetAmount}>₹{totalSpent.toLocaleString('en-IN')}</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 20 }]}>Recent Transactions</Text>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top']}>
            <FlatList 
                data={expenses}
                keyExtractor={(item) => item._id}
                ListHeaderComponent={renderDashboardHeader}
                renderItem={({ item }) => (
                    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.cardMain}>
                            <View>
                                <Text style={[styles.merchantName, { color: colors.text }]}>{item.title}</Text>
                                <Text style={{ color: item.status === 'Approved' ? '#10b981' : '#f59e0b', fontSize: 12 }}>{item.status}</Text>
                            </View>
                            <Text style={[styles.amountText, { color: colors.text }]}>₹{item.amount}</Text>
                        </View>
                    </View>
                )}
                onRefresh={() => fetchExpenses(true)}
                refreshing={refreshing}
                contentContainerStyle={{ padding: 20 }}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 }, headerContainer: { marginBottom: 10 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    userProfileSection: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatarImg: { width: 50, height: 50, borderRadius: 25 },
    welcomeTextColumn: { justifyContent: 'center' }, greeting: { fontSize: 18, fontWeight: 'bold' },
    roleBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 2 },
    roleText: { fontSize: 10, fontWeight: 'bold' },
    headerActions: { flexDirection: 'row', gap: 8 },
    iconBtn: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    addButton: { backgroundColor: '#6366F1', width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    budgetCard: { backgroundColor: '#6366F1', borderRadius: 20, padding: 20 },
    budgetLabel: { color: '#fff', opacity: 0.8 }, budgetAmount: { color: '#fff', fontSize: 28, fontWeight: 'bold' },
    sectionTitle: { fontSize: 18, fontWeight: 'bold' },
    card: { padding: 15, borderRadius: 15, marginBottom: 10, borderWidth: 1 },
    cardMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    merchantName: { fontSize: 16, fontWeight: '600' }, amountText: { fontSize: 16, fontWeight: 'bold' }
});