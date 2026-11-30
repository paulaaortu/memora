import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "../context/AuthContext";

export default function HomeScreen() {
  const { session, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#BA0071" />
        <Text style={styles.loadingText}>Cargando estancia...</Text>
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/user" />;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.brand}>Memora</Text>
        <Text style={styles.title}>Habitación {session.habitacionNumero}</Text>
        <Text style={styles.subtitle}>Reserva: {session.reservaNumero}</Text>
        <Text style={styles.info}>Correo: {session.email}</Text>
        <Text style={styles.info}>
          Estancia: {session.entrada} — {session.salida}
        </Text>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={logout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#4A2D28",
    fontSize: 14,
  },
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 28,
    width: "100%",
    maxWidth: 480,
    borderWidth: 1,
    borderColor: "#E8DED8",
    alignItems: "center",
  },
  brand: {
    fontSize: 22,
    fontWeight: "800",
    color: "#BA0071",
    letterSpacing: 3,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#4A2D28",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#BA0071",
    marginBottom: 12,
  },
  info: {
    fontSize: 14,
    color: "#876D68",
    marginBottom: 4,
  },
  logoutBtn: {
    marginTop: 20,
    backgroundColor: "#BA0071",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  logoutText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
