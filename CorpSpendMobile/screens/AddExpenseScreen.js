import React, { useState, useContext, useEffect } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, 
    ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker'; 
import * as ImageManipulator from 'expo-image-manipulator';
import { ThemeContext } from '../constants/ThemeContext'; 
import { API_URL } from '../constants/Config';

export default function AddExpenseScreen({ navigation }) {
    const { colors } = useContext(ThemeContext);
    
    // Form States
    const [title, setTitle] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('General');
    const [currency, setCurrency] = useState('INR');
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [expenseDate, setExpenseDate] = useState(''); 
    
    // Status States
    const [loading, setLoading] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [receiptUri, setReceiptUri] = useState(null);

    // --- SMART SCAN LOGIC (Decimal Priority & Date Fix) ---
    const handleSmartScan = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') return Alert.alert("Error", "Camera access denied.");

        let result = await ImagePicker.launchCameraAsync({ quality: 0.8 });

        if (!result.canceled && result.assets[0].uri) {
            setIsScanning(true);
            const capturedUri = result.assets[0].uri;
            setReceiptUri(capturedUri); 

            try {
                const manipResult = await ImageManipulator.manipulateAsync(
                    capturedUri, [{ resize: { width: 1200 } }], 
                    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
                );

                let ocrFormData = new FormData();
                ocrFormData.append('file', { uri: manipResult.uri, name: 'receipt.jpg', type: 'image/jpeg' });
                ocrFormData.append('apikey', 'K82835331288957'); 
                ocrFormData.append('isTable', 'true'); 

                const response = await fetch('https://api.ocr.space/parse/image', { method: 'POST', body: ocrFormData });
                const data = await response.json();
                
                if (data.ParsedResults && data.ParsedResults.length > 0) {
                    const text = data.ParsedResults[0].ParsedText;
                    const lowerText = text.toLowerCase();
                    console.log("OCR RAW OUTPUT:", text);

                    // 1. SMART AMOUNT EXTRACTION (Ignores Receipt IDs)
                    // Step A: Look for numbers with specifically 2 decimals (Standard Price format)
                    const priceMatches = text.match(/[\d,]+\.\d{2}/g);
                    
                    if (priceMatches) {
                        const numericValues = priceMatches.map(val => parseFloat(val.replace(/,/g, '')));
                        // Highest decimal value is the Total (e.g., 1312.50)
                        setAmount(Math.max(...numericValues).toString());
                    } else {
                        // Step B: Fallback if no decimals, but ignore massive Receipt ID numbers
                        const allNumbers = text.match(/\d+/g);
                        if (allNumbers) {
                            const filtered = allNumbers
                                .map(n => parseFloat(n))
                                .filter(n => n < 50000); // Filter out numbers like 847291
                            if (filtered.length > 0) setAmount(Math.max(...filtered).toString());
                        }
                    }

                    // 2. DATE EXTRACTION (Fixed for 26-Feb-2026)
                    const dateRegex = /(\d{1,2})[-/\s](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[-/\s](\d{4})/i;
                    const dateMatch = text.match(dateRegex);
                    if (dateMatch) setExpenseDate(dateMatch[0]);

                    // 3. SMART CATEGORIZATION
                    if (lowerText.includes('cafe') || lowerText.includes('food')) setCategory('Food');
                    if (lowerText.includes('hotel') || lowerText.includes('stay') || lowerText.includes('marriott')) setCategory('Travel');

                    // 4. MERCHANT & PAYMENT EXTRACTION
                    const lines = text.split('\n').filter(l => l.trim().length > 3);
                    if (lines.length > 0) setTitle(lines[0].trim());
                    
                    const payMatch = text.match(/(?:Paid via|Method|Payment)\s*[:\.]?\s*(Corporate Card|Card|UPI|Cash|Netbanking)/i);
                    if (payMatch) setPaymentMethod(payMatch[1]);

                    Alert.alert("Scan Success", "Receipt data synchronized.");
                }
            } catch (error) {
                Alert.alert("Scan Failed", "Please enter details manually.");
            } finally { setIsScanning(false); }
        }
    };

    const submitExpense = async () => {
        if (!title || !amount) return Alert.alert('Error', 'Amount and Description are required.');
        setLoading(true);
        const formData = new FormData();
        formData.append('title', title);
        formData.append('amount', amount);
        formData.append('category', category);
        formData.append('paymentMethod', paymentMethod);
        formData.append('expenseDate', expenseDate); 

        if (receiptUri) {
            const filename = receiptUri.split('/').pop();
            const type = `image/${filename.split('.').pop()}`;
            formData.append('receipt', { uri: receiptUri, name: filename, type });
        }

        try {
            const token = await AsyncStorage.getItem('userToken');
            await axios.post(`${API_URL}/expenses`, formData, {
                headers: { 'Content-Type': 'multipart/form-data', 'x-auth-token': token }
            });
            navigation.goBack();
        } catch (error) {
            Alert.alert("Upload Failed", "Check your server connection.");
        } finally { setLoading(false); }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                        <Ionicons name="chevron-back" size={28} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>New Expense</Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <TouchableOpacity style={styles.scanBox} onPress={handleSmartScan} disabled={isScanning}>
                        {isScanning ? (
                            <ActivityIndicator color="#6366F1" size="large" />
                        ) : (
                            <><View style={styles.cameraCircle}><Ionicons name="camera" size={32} color="#6366F1" /></View><Text style={styles.scanText}>{receiptUri ? "Receipt Captured ✓" : "Tap to Scan"}</Text></>
                        )}
                    </TouchableOpacity>

                    <View style={styles.row}>
                        <View style={styles.halfInput}>
                            <Text style={styles.label}>DATE OF EXPENSE</Text>
                            <TextInput 
                                style={[styles.disabledBox, { backgroundColor: colors.card, color: colors.text }]}
                                value={expenseDate}
                                onChangeText={setExpenseDate}
                                placeholder="DD-MMM-YYYY"
                                placeholderTextColor={colors.subtext}
                            />
                        </View>
                        <View style={styles.halfInput}>
                            <Text style={styles.label}>CATEGORY</Text>
                            <View style={[styles.disabledBox, { backgroundColor: colors.card }]}><Text style={{ color: colors.text }}>{category}</Text></View>
                        </View>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>AMOUNT (₹)</Text>
                        <TextInput 
                            style={[styles.mainInput, { backgroundColor: colors.card, borderColor: '#6366F1' }]}
                            value={amount}
                            onChangeText={setAmount}
                            keyboardType="numeric"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>MERCHANT / DESCRIPTION</Text>
                        <TextInput 
                            style={[styles.subInput, { backgroundColor: colors.card }]}
                            value={title}
                            onChangeText={setTitle}
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>PAYMENT METHOD</Text>
                        <TextInput 
                            style={[styles.subInput, { backgroundColor: colors.card, borderColor: '#6366F1', borderWidth: 1 }]}
                            value={paymentMethod}
                            onChangeText={setPaymentMethod}
                        />
                    </View>

                    <TouchableOpacity style={styles.submitBtn} onPress={submitExpense} disabled={loading}>
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Submit Expense</Text>}
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
    headerTitle: { fontSize: 22, fontWeight: 'bold' },
    backBtn: { width: 40, height: 40, backgroundColor: '#1a1d2e', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    scrollContent: { paddingHorizontal: 24, paddingBottom: 40 },
    scanBox: { height: 180, borderStyle: 'dashed', borderWidth: 2, borderColor: '#6366F1', borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 30, marginTop: 10 },
    cameraCircle: { width: 60, height: 60, backgroundColor: '#6366F120', borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
    scanText: { color: '#fff', fontSize: 16, fontWeight: '600' },
    row: { flexDirection: 'row', gap: 15, marginBottom: 25 },
    halfInput: { flex: 1 },
    label: { color: '#94a3b8', fontSize: 12, fontWeight: 'bold', letterSpacing: 1, marginBottom: 10 },
    disabledBox: { height: 55, borderRadius: 15, justifyContent: 'center', paddingHorizontal: 15 },
    inputGroup: { marginBottom: 25 },
    mainInput: { height: 75, borderRadius: 20, borderWidth: 2, paddingHorizontal: 20, fontSize: 24, fontWeight: 'bold', color: '#fff' },
    subInput: { height: 60, borderRadius: 15, paddingHorizontal: 15, color: '#fff', fontSize: 16 },
    submitBtn: { backgroundColor: '#6366F1', height: 65, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginTop: 10, elevation: 5 },
    submitBtnText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});