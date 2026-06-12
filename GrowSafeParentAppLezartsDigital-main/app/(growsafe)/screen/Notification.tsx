import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import NavBar from './NavBar';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Notification() {
  // Sample notification data
  const notifications = [
    { id: 1, message: "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", time: "52 min ago" },
    { id: 2, message: "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.", time: "1 heure ago" },
    { id: 3, message: "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.", time: "2 heures ago" },
    { id: 4, message: "Duis aute irure dolor in reprehenderit in voluptate velit.", time: "3 heures ago" },
    { id: 5, message: "Excepteur sint occaecat cupidatat non proident.", time: "4 heures ago" },
    { id: 6, message: "Sunt in culpa qui officia deserunt mollit anim id est laborum.", time: "5 heures ago" },
    { id: 7, message: "Nemo enim ipsam voluptatem quia voluptas sit aspernatur.", time: "6 heures ago" },
  ];

  return (
    <View style={Styles.container}>
      <NavBar/>
      
      <ScrollView style={Styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* Title Section with Notification Badge */}
        <View style={Styles.titleContainer}>
          <View style={Styles.titleWithBadge}>
            <Text style={Styles.titleText}>Notification</Text>
            <View style={Styles.notificationCircle}>
              <Text style={Styles.notificationNumber}>3</Text>
            </View>
          </View>
        </View>

        {/* Options Section */}
        <View style={Styles.optionsContainer}>
          <TouchableOpacity>
            <Text style={Styles.optionText}>Afficher tout</Text>
          </TouchableOpacity>
          <TouchableOpacity>
            <Text style={Styles.optionText}>Marquez-nous tous lus</Text>
          </TouchableOpacity>
        </View>

        {/* Notifications List */}
        <View style={Styles.notificationsList}>
          {notifications.map((notification) => (
            <TouchableOpacity key={notification.id} style={Styles.notificationCard}>
              <View style={Styles.notificationContent}>
                <Text style={Styles.notificationMessage}>{notification.message}</Text>
                <Text style={Styles.notificationTime}>{notification.time}</Text>
              </View>
              
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.04,
    paddingTop: screenHeight * 0.02,
  },
  titleContainer: {
    marginBottom: screenHeight * 0.03,
    
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    
  },
  titleText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.05, 20),
    fontWeight: 'bold',
    color: '#000000',
    marginRight: 10, // Added small margin here
  },
  notificationCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EF7E56',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationNumber: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  optionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: screenHeight * 0.03,
    paddingHorizontal: screenWidth * 0.01,
  },
  optionText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: '#B4B4B4',
  },
  notificationsList: {
    marginBottom: screenHeight * 0.05,
  },
  notificationCard: {
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    padding: screenWidth * 0.04,
    marginBottom: screenHeight * 0.015,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  notificationContent: {
    flex: 1,
  },
  notificationMessage: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: '#B4B4B4',
    marginBottom: 5,
    lineHeight: 20,
  },
  notificationTime: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: '#B4B4B4',
    opacity: 0.8,
  },

});