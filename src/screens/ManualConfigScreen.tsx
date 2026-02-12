import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert } from 'react-native';
import { useSquareConfig } from '../context/ConfigContext';

export default function ManualConfigScreen({ navigation }: any) {
  const { squareConfig, setSquareConfig } = useSquareConfig();

  // Local state for form inputs
  const [appId, setAppId] = useState('');
  const [token, setToken] = useState('');
  const [locId, setLocId] = useState('');

  // Load existing config into inputs on mount
  useEffect(() => {
    setAppId(squareConfig.applicationId);
    setToken(squareConfig.accessToken);
    setLocId(squareConfig.locationId);
  }, [squareConfig]);

  const handleSave = async () => {
    await setSquareConfig({
      applicationId: appId,
      accessToken: token,
      locationId: locId,
    });
    Alert.alert('Success', 'Configuration saved!');
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Application ID</Text>
      <TextInput
        style={styles.input}
        value={appId}
        onChangeText={setAppId}
        placeholder="sq0idp-..."
      />

      <Text style={styles.label}>Access Token</Text>
      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}
        secureTextEntry
        placeholder="sq0atp-..."
      />

      <Text style={styles.label}>Location ID</Text>
      <TextInput
        style={styles.input}
        value={locId}
        onChangeText={setLocId}
      />

      <Button title="Save Configuration" onPress={handleSave} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  label: { fontWeight: 'bold', marginTop: 15, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    borderRadius: 5,
  },
});