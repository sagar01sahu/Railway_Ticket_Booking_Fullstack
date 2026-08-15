package com.example.Railway_Ticket_Booking.Configuration;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.RedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

@Configuration
@EnableCaching
public class RedisConfiguration {
    @Bean
    public RedisCacheManager redisCacheManager(RedisConnectionFactory redisConnectionFactory){
        RedisCacheConfiguration defaultconfig= RedisCacheConfiguration.defaultCacheConfig().entryTtl(Duration.ofMinutes(1))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(RedisSerializer.json()));
        Map<String,RedisCacheConfiguration> cacheconfiguration=new HashMap<>();
        cacheconfiguration.put("user",defaultconfig.entryTtl(Duration.ofMinutes(1)));
        cacheconfiguration.put("Train",defaultconfig.entryTtl(Duration.ofMinutes(1)));
        return RedisCacheManager.builder(redisConnectionFactory).cacheDefaults(defaultconfig).withInitialCacheConfigurations(cacheconfiguration).build();
    }
}
